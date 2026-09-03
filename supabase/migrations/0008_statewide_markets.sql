-- =============================================================================
-- Statewide expansion: Texas and Oklahoma
--
-- The product was built for one city. The locality model reflected that: a
-- single `localities` row with seven ZIP codes, and providers picking ZIPs from
-- a list short enough to render as checkboxes. Across two states that list is
-- roughly 3,300 entries, which is not a picker anyone can use.
--
-- WHAT CHANGES
--
-- Geography becomes two levels rather than one:
--
--   states    TX and OK. The outer boundary — a request outside them is refused.
--   markets   The metros and cities within a state that a business actually
--             sells into. This is the unit providers choose and homeowners
--             identify with, and the unit sponsored inventory is sold by.
--
-- Every state also gets a catch-all market ("Elsewhere in Texas"), so a rural
-- address is still serviceable rather than being turned away for not living in
-- a metro. Statewide means statewide.
--
-- ZIP codes stay on the record for precision, but they are no longer the
-- membership test — the market is. ZIP validation drops to a state-level range
-- check, which is honest about what it can actually prove without a geocoder.
--
-- WHAT DOES NOT CHANGE
--
-- The three-provider cap, the consent model, the credential rules, and every
-- row-level security policy are untouched. Expanding the map does not relax any
-- of them.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- States
-- -----------------------------------------------------------------------------

create table public.states (
  code       char(2) primary key,
  name       text not null unique,
  slug       text not null unique,
  time_zone  text not null default 'America/Chicago',
  is_active  boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.states (code, name, slug, time_zone, is_active) values
  ('TX', 'Texas',    'texas',    'America/Chicago', true),
  ('OK', 'Oklahoma', 'oklahoma', 'America/Chicago', true);

alter table public.states enable row level security;

create policy "active states are readable by anyone"
  on public.states for select using (is_active);
create policy "admins manage states"
  on public.states for all using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Markets — the metros and cities we sell into
-- -----------------------------------------------------------------------------

create type market_kind as enum ('metro', 'city', 'statewide_other');

create table public.markets (
  id            uuid primary key default gen_random_uuid(),
  state_code    char(2) not null references public.states (code) on delete restrict,
  name          text not null,
  slug          text not null unique,
  kind          market_kind not null default 'metro',
  -- Short description used on the market landing page.
  description   text not null default '',
  display_order integer not null default 0,
  is_active     boolean not null default true,
  /**
   * The fallback market for its state. Exactly one per state, and it is what
   * makes "statewide" true: an address that is not in any listed metro still
   * has somewhere to belong.
   */
  is_catch_all  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (state_code, name)
);

create unique index markets_one_catch_all_per_state_idx
  on public.markets (state_code) where is_catch_all;

create index markets_active_idx on public.markets (state_code, display_order) where is_active;

create trigger markets_set_updated_at
  before update on public.markets
  for each row execute function public.set_updated_at();

alter table public.markets enable row level security;

create policy "active markets are readable by anyone"
  on public.markets for select using (is_active or public.is_admin());
create policy "admins manage markets"
  on public.markets for all using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Which markets a provider serves
--
-- Replaces per-ZIP rows as the membership test. `provider_service_areas` is
-- kept: a business may still want to name specific ZIP codes on its profile,
-- and that is display detail rather than matching input.
-- -----------------------------------------------------------------------------

create table public.provider_markets (
  id          uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  market_id   uuid not null references public.markets (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (provider_id, market_id)
);

create index provider_markets_market_idx on public.provider_markets (market_id);

alter table public.provider_markets enable row level security;

create policy "provider markets follow the business"
  on public.provider_markets for select
  using (public.is_provider_member(provider_id) or public.is_admin());
create policy "provider members manage their own markets"
  on public.provider_markets for all
  using (public.is_provider_member(provider_id) or public.is_admin())
  with check (public.is_provider_member(provider_id) or public.is_admin());

-- -----------------------------------------------------------------------------
-- Records gain a market
-- -----------------------------------------------------------------------------

alter table public.providers
  add column if not exists state_code char(2) references public.states (code);

alter table public.service_requests
  add column if not exists market_id uuid references public.markets (id) on delete restrict;

alter table public.garage_sales
  add column if not exists market_id uuid references public.markets (id) on delete restrict;

alter table public.sponsored_placements
  add column if not exists market_id uuid references public.markets (id) on delete cascade;

create index service_requests_market_idx on public.service_requests (market_id, status);
create index garage_sales_market_idx on public.garage_sales (market_id, start_at)
  where status = 'published';

-- =============================================================================
-- Seed the markets
--
-- Metro names are the ordinary ones people use for where they live, not census
-- statistical-area titles. The catch-all row per state is what keeps coverage
-- genuinely statewide.
-- =============================================================================

insert into public.markets (state_code, name, slug, kind, display_order, is_catch_all, description) values
  -- Texas
  ('TX', 'Dallas–Fort Worth',   'dallas-fort-worth',   'metro', 1,  false, 'Dallas, Fort Worth, Plano, Arlington, Frisco, McKinney, Irving, Denton and the surrounding suburbs.'),
  ('TX', 'Houston',             'houston',             'metro', 2,  false, 'Houston, Sugar Land, The Woodlands, Katy, Pearland and the surrounding area.'),
  ('TX', 'San Antonio',         'san-antonio',         'metro', 3,  false, 'San Antonio, New Braunfels, Schertz and the surrounding area.'),
  ('TX', 'Austin',              'austin',              'metro', 4,  false, 'Austin, Round Rock, Cedar Park, Georgetown, San Marcos and the surrounding area.'),
  ('TX', 'El Paso',             'el-paso',             'metro', 5,  false, 'El Paso and the surrounding area.'),
  ('TX', 'Corpus Christi',      'corpus-christi',      'metro', 6,  false, 'Corpus Christi, Portland and the coastal bend.'),
  ('TX', 'Rio Grande Valley',   'rio-grande-valley',   'metro', 7,  false, 'McAllen, Edinburg, Mission, Brownsville, Harlingen and the valley.'),
  ('TX', 'Lubbock',             'lubbock',             'metro', 8,  false, 'Lubbock and the surrounding South Plains.'),
  ('TX', 'Amarillo',            'amarillo',            'metro', 9,  false, 'Amarillo, Canyon and the Panhandle.'),
  ('TX', 'Waco',                'waco',                'metro', 10, false, 'Waco, Hewitt, Woodway and the surrounding area.'),
  ('TX', 'Killeen–Temple',      'killeen-temple',      'metro', 11, false, 'Killeen, Temple, Belton, Harker Heights and Fort Cavazos.'),
  ('TX', 'Beaumont–Port Arthur','beaumont-port-arthur','metro', 12, false, 'Beaumont, Port Arthur, Orange and the Golden Triangle.'),
  ('TX', 'Midland–Odessa',      'midland-odessa',      'metro', 13, false, 'Midland, Odessa and the Permian Basin.'),
  ('TX', 'Tyler–Longview',      'tyler-longview',      'metro', 14, false, 'Tyler, Longview, Marshall and East Texas.'),
  ('TX', 'Bryan–College Station','bryan-college-station','metro',15, false, 'Bryan, College Station and the Brazos Valley.'),
  ('TX', 'Abilene',             'abilene',             'metro', 16, false, 'Abilene and the Big Country.'),
  ('TX', 'Wichita Falls',       'wichita-falls',       'metro', 17, false, 'Wichita Falls and North Texas.'),
  ('TX', 'Laredo',              'laredo',              'metro', 18, false, 'Laredo and Webb County.'),
  ('TX', 'San Angelo',          'san-angelo',          'metro', 19, false, 'San Angelo and the Concho Valley.'),
  ('TX', 'Texarkana',           'texarkana',           'metro', 20, false, 'Texarkana and the surrounding area.'),
  ('TX', 'Victoria',            'victoria',            'metro', 21, false, 'Victoria and the Crossroads.'),
  ('TX', 'Sherman–Denison',     'sherman-denison',     'metro', 22, false, 'Sherman, Denison and Grayson County.'),
  ('TX', 'Elsewhere in Texas',  'elsewhere-in-texas',  'statewide_other', 99, true, 'Anywhere in Texas outside the metros listed above.'),

  -- Oklahoma
  ('OK', 'Oklahoma City',       'oklahoma-city',       'metro', 1,  false, 'Oklahoma City, Norman, Edmond, Moore, Midwest City and the surrounding area.'),
  ('OK', 'Tulsa',               'tulsa',               'metro', 2,  false, 'Tulsa, Broken Arrow, Owasso, Jenks, Bixby and the surrounding area.'),
  ('OK', 'Lawton',              'lawton',              'metro', 3,  false, 'Lawton, Fort Sill and Comanche County.'),
  ('OK', 'Enid',                'enid',                'metro', 4,  false, 'Enid and Garfield County.'),
  ('OK', 'Stillwater',          'stillwater',          'metro', 5,  false, 'Stillwater and Payne County.'),
  ('OK', 'Muskogee',            'muskogee',            'metro', 6,  false, 'Muskogee and the surrounding area.'),
  ('OK', 'Bartlesville',        'bartlesville',        'metro', 7,  false, 'Bartlesville and Washington County.'),
  ('OK', 'Ardmore',             'ardmore',             'metro', 8,  false, 'Ardmore and Carter County.'),
  ('OK', 'Shawnee',             'shawnee',             'metro', 9,  false, 'Shawnee and Pottawatomie County.'),
  ('OK', 'Ponca City',          'ponca-city',          'metro', 10, false, 'Ponca City and Kay County.'),
  ('OK', 'Duncan',              'duncan',              'metro', 11, false, 'Duncan and Stephens County.'),
  ('OK', 'McAlester',           'mcalester',           'metro', 12, false, 'McAlester and Pittsburg County.'),
  ('OK', 'Durant',              'durant',              'metro', 13, false, 'Durant and Bryan County.'),
  ('OK', 'Elsewhere in Oklahoma','elsewhere-in-oklahoma','statewide_other', 99, true, 'Anywhere in Oklahoma outside the metros listed above.');

-- =============================================================================
-- ZIP validation
--
-- A ZIP now proves which *state* an address is in, not which market. That is
-- deliberate: the market is chosen explicitly, and a range check is the honest
-- limit of what we can prove without a geocoding provider. Spec §14 already
-- requires flagging ambiguous entries for review when no geocoder is
-- configured, and this is that fallback rather than a claim of precision.
-- =============================================================================

create or replace function public.zip_state(candidate text)
returns char(2)
language plpgsql
immutable
as $$
declare
  n integer;
begin
  if candidate !~ '^\d{5}$' then
    return null;
  end if;

  n := candidate::integer;

  -- Texas: the main 75000–79999 block, the El Paso 885xx block, and two
  -- Austin ZIPs that sit inside Oklahoma's numeric range.
  if n between 75001 and 79999 then return 'TX'; end if;
  if n between 88510 and 88595 then return 'TX'; end if;
  if n in (73301, 73344)        then return 'TX'; end if;

  -- Oklahoma: the OKC block and the main body.
  if n between 73001 and 73199 then return 'OK'; end if;
  if n between 73401 and 74966 then return 'OK'; end if;

  return null;
end;
$$;

comment on function public.zip_state(text) is
  'Best-effort state for a 5-digit ZIP, by numeric range. Approximate by design — replace with geocoding when a provider is configured.';

/** True when the ZIP falls in a state we currently operate in. */
create or replace function public.is_serviceable_zip(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.states s
    where s.code = public.zip_state(candidate)
      and s.is_active
  );
$$;

/**
 * A record must sit in an active market, and its ZIP must agree with that
 * market's state. Catching the mismatch here stops a Tulsa ZIP being filed
 * under a Houston market by a broken form or a bad import.
 */
create or replace function public.enforce_market_location()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  market_state char(2);
  zip_state_code char(2);
begin
  if new.market_id is null then
    raise exception 'A location is required: choose the city or metro this is in'
      using errcode = '23514';
  end if;

  select m.state_code into market_state
  from public.markets m
  join public.states s on s.code = m.state_code
  where m.id = new.market_id and m.is_active and s.is_active;

  if market_state is null then
    raise exception 'That location is not one we currently serve'
      using errcode = '23514';
  end if;

  zip_state_code := public.zip_state(new.zip_code);

  if zip_state_code is null then
    raise exception 'ZIP code % is outside the states we serve', new.zip_code
      using errcode = '23514';
  end if;

  if zip_state_code <> market_state then
    raise exception 'ZIP code % is in % but the chosen location is in %',
      new.zip_code, zip_state_code, market_state
      using errcode = '23514';
  end if;

  return new;
end;
$$;

-- Replace the Plano-only ZIP triggers.
drop trigger if exists service_requests_enforce_zip on public.service_requests;
drop trigger if exists garage_sales_enforce_zip on public.garage_sales;

create trigger service_requests_enforce_location
  before insert or update of zip_code, market_id on public.service_requests
  for each row execute function public.enforce_market_location();

create trigger garage_sales_enforce_location
  before insert or update of zip_code, market_id on public.garage_sales
  for each row execute function public.enforce_market_location();

-- =============================================================================
-- Sponsored inventory becomes per market
--
-- Five slots for the whole of Texas would be both unsellable and irrelevant —
-- a Tulsa homeowner should not see a Houston sponsor. The cap is now five per
-- category per market, which keeps scarcity while making placement mean
-- something locally.
-- =============================================================================

drop index if exists public.sponsored_placements_active_slot_idx;
drop index if exists public.sponsored_placements_category_idx;

create unique index sponsored_placements_active_slot_idx
  on public.sponsored_placements (category_id, market_id, display_order)
  where status = 'active';

create index sponsored_placements_category_market_idx
  on public.sponsored_placements (category_id, market_id, display_order)
  where status = 'active';

create or replace function public.enforce_placement_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  provider_ok boolean;
  offers_category boolean;
  serves_market boolean;
  active_count integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  if new.market_id is null then
    raise exception 'A sponsored placement must name the market it runs in'
      using errcode = '23514';
  end if;

  select (p.application_status = 'approved' and p.publication_status = 'published')
    into provider_ok
  from public.providers p
  where p.id = new.provider_id;

  if not coalesce(provider_ok, false) then
    raise exception 'A sponsored placement requires an approved, published provider'
      using errcode = '23514';
  end if;

  select exists (
    select 1 from public.provider_services ps
    where ps.provider_id = new.provider_id and ps.category_id = new.category_id
  ) into offers_category;

  if not offers_category then
    raise exception 'A provider cannot sponsor a category it does not offer'
      using errcode = '23514';
  end if;

  -- New with statewide: paying for Houston does not put you in front of Tulsa.
  select exists (
    select 1 from public.provider_markets pm
    where pm.provider_id = new.provider_id and pm.market_id = new.market_id
  ) into serves_market;

  if not serves_market then
    raise exception 'A provider cannot sponsor a market it does not serve'
      using errcode = '23514';
  end if;

  select count(*)
    into active_count
  from public.sponsored_placements sp
  where sp.category_id = new.category_id
    and sp.market_id = new.market_id
    and sp.id <> new.id
    and sp.status = 'active';

  if active_count >= 5 then
    raise exception 'A category may have at most five active sponsored placements per market'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

-- =============================================================================
-- Migrate the existing Plano data
--
-- Plano is a city inside Dallas–Fort Worth, so everything that was scoped to
-- the old locality moves there rather than being deleted.
-- =============================================================================

do $$
declare
  dfw uuid;
begin
  select id into dfw from public.markets where slug = 'dallas-fort-worth';

  update public.service_requests set market_id = dfw where market_id is null;
  update public.garage_sales      set market_id = dfw where market_id is null;
  update public.providers set state_code = 'TX' where state_code is null;

  -- Provider markets must exist before any placement is stamped: the
  -- eligibility trigger now refuses a placement in a market the provider does
  -- not serve, and it fires on UPDATE as well as INSERT.
  insert into public.provider_markets (provider_id, market_id)
  select p.id, dfw from public.providers p
  on conflict (provider_id, market_id) do nothing;

  update public.sponsored_placements set market_id = dfw where market_id is null;
end $$;

-- The old single-city tables are no longer the source of truth. Kept for one
-- release rather than dropped, so a rollback does not lose the Plano ZIP list.
comment on table public.localities is
  'DEPRECATED by markets/states in 0008. Retained for one release; do not read.';
comment on table public.locality_zip_codes is
  'DEPRECATED by markets/states in 0008. Retained for one release; do not read.';
comment on table public.locality_neighborhoods is
  'DEPRECATED by markets/states in 0008. Retained for one release; do not read.';
