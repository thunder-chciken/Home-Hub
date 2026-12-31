-- =============================================================================
-- Home Hub — towns and five-digit ZIP codes (statewide geography)
--
-- Oklahoma rollout Council, 2026-12-30: load every incorporated city and town
-- and every ZIP code area once, from free US Census data, then publish town
-- pages one at a time. `zip_prefixes` (0010) still maps a ZIP3 to a metro;
-- these tables add the town level underneath it:
--
--   towns       Census incorporated places (TIGERweb, 2020 Census): name,
--               population, housing units, centre point, simplified city
--               limits, the metro it belongs to, and its page status.
--   zip_codes   Census ZIP Code Tabulation Areas (ZCTAs): centre point,
--               population, housing units.
--   zip_towns   Which towns each ZIP overlaps, with an estimate of how many
--               homes of the town sit in it. The primary town is the one with
--               the most. ZIPs that touch no town point at the nearest one
--               (match = 'nearest').
--
-- ZCTAs are the Census Bureau's approximation of USPS ZIP codes, not the
-- same thing; a few PO-box-only ZIPs have no ZCTA and are simply not found.
-- Data is rebuilt by scripts/geo/build_oklahoma.py and loaded by
-- scripts/db-seed-towns.mts. Census data is public domain.
--
-- page_status is the Council's publish gate: 'live' has a page at page_path;
-- 'soon' is on the rollout list but has no page yet; 'none' is everything
-- else. Only admins change it.
-- =============================================================================

create table public.towns (
  geoid          char(7) primary key check (geoid ~ '^\d{7}$'),
  state_code     char(2) not null references public.states (code) on delete cascade,
  slug           text not null check (slug ~ '^[a-z0-9-]{2,80}$'),
  name           text not null check (char_length(name) between 1 and 120),
  kind           text not null check (kind in ('city', 'town')),
  population     integer not null default 0 check (population >= 0),
  housing_units  integer not null default 0 check (housing_units >= 0),
  land_sq_mi     numeric(9, 2) not null default 0,
  latitude       double precision not null,
  longitude      double precision not null,
  market_id      uuid references public.markets (id) on delete set null,
  main_zip       char(5),
  page_status    text not null default 'none' check (page_status in ('live', 'soon', 'none')),
  page_path      text check (page_path is null or page_path ~ '^/[a-z0-9/-]*$'),
  -- GeoJSON geometry (Polygon or MultiPolygon), simplified to about 30 m.
  boundary       jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (state_code, slug),
  check (page_status <> 'live' or page_path is not null)
);

create index towns_market_idx on public.towns (market_id);
create index towns_name_idx on public.towns (state_code, lower(name) text_pattern_ops);

create trigger towns_set_updated_at
  before update on public.towns
  for each row execute function public.set_updated_at();

create table public.zip_codes (
  zip            char(5) primary key check (zip ~ '^\d{5}$'),
  state_code     char(2) not null references public.states (code) on delete cascade,
  latitude       double precision not null,
  longitude      double precision not null,
  population     integer not null default 0,
  housing_units  integer not null default 0,
  created_at     timestamptz not null default now()
);

create index zip_codes_state_idx on public.zip_codes (state_code);

create table public.zip_towns (
  zip            char(5) not null references public.zip_codes (zip) on delete cascade,
  town_geoid     char(7) not null references public.towns (geoid) on delete cascade,
  share_of_zip   numeric(6, 4) not null default 0,
  share_of_town  numeric(6, 4) not null default 0,
  est_homes      integer not null default 0,
  is_primary     boolean not null default false,
  match          text not null check (match in ('overlap', 'nearest')),
  primary key (zip, town_geoid)
);

create index zip_towns_town_idx on public.zip_towns (town_geoid);
create unique index zip_towns_one_primary on public.zip_towns (zip) where is_primary;

alter table public.towns enable row level security;
alter table public.zip_codes enable row level security;
alter table public.zip_towns enable row level security;

create policy "towns are readable by anyone" on public.towns for select using (true);
create policy "admins manage towns" on public.towns for all
  using (public.is_admin()) with check (public.is_admin());

create policy "zip codes are readable by anyone" on public.zip_codes for select using (true);
create policy "admins manage zip codes" on public.zip_codes for all
  using (public.is_admin()) with check (public.is_admin());

create policy "zip towns are readable by anyone" on public.zip_towns for select using (true);
create policy "admins manage zip towns" on public.zip_towns for all
  using (public.is_admin()) with check (public.is_admin());
