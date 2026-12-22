-- =============================================================================
-- Home Hub — real estate agents and their listings (realtor panel)
--
-- Council vote 2026-12-21 (realtor-panel verdict). Agents post their own
-- listings; every call, text and email goes straight to the agent. Home Hub
-- checks the agent's Oklahoma license once and approves each listing before
-- it appears on a town page.
--
-- Column names on agent_listings follow the RESO Data Dictionary in
-- snake_case (list_price -> ListPrice, bedrooms_total -> BedroomsTotal …) so an
-- MLS feed can map onto them later without renaming. Money is integer cents,
-- like every other money column in this schema.
--
-- Being an agent is not a user_role. Any signed-in account can hold one agent
-- profile, keyed by its user id; what an agent may do is decided here.
--
-- Privileged columns (license check, review decisions) are guarded by triggers
-- for the same reason as 0005/0012/0014: RLS decides which rows you may write,
-- never which columns.
-- =============================================================================

create type agent_listing_status as enum ('Active', 'Pending', 'Closed');
create type agent_listing_review as enum ('waiting', 'approved', 'removed');

-- -----------------------------------------------------------------------------
-- Agents
-- -----------------------------------------------------------------------------

create table public.agents (
  id                  uuid primary key references public.profiles (id) on delete cascade,
  full_name           text   not null check (char_length(full_name) between 1 and 120),
  brokerage           text   not null check (char_length(brokerage) between 1 and 160),
  phone               text   not null check (char_length(phone) between 7 and 40),
  email               citext not null,
  -- Oklahoma Real Estate Commission license number.
  license_number      text   not null check (char_length(license_number) between 2 and 40),
  bio                 text   not null default '' check (char_length(bio) <= 1000),
  headshot_path       text,
  -- Set by a Home Hub admin after checking the OREC public lookup.
  license_checked_at  timestamptz,
  license_checked_by  uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger agents_set_updated_at
  before update on public.agents
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Listings
-- -----------------------------------------------------------------------------

create table public.agent_listings (
  id                        uuid primary key default gen_random_uuid(),
  agent_id                  uuid not null references public.agents (id) on delete cascade,
  listing_id                text not null default '' check (char_length(listing_id) <= 40), -- MLS #
  unparsed_address          text not null check (char_length(unparsed_address) between 3 and 200),
  -- Home Hub town slug, e.g. 'broken-arrow'.
  town                      text not null check (town ~ '^[a-z0-9-]{2,60}$'),
  postal_code               text not null default '' check (postal_code ~ '^([0-9]{5})?$'),
  list_price_cents          bigint not null check (list_price_cents > 0),
  bedrooms_total            integer not null default 0 check (bedrooms_total between 0 and 50),
  bathrooms_total_integer   integer not null default 0 check (bathrooms_total_integer between 0 and 50),
  living_area               integer not null default 0 check (living_area between 0 and 100000),
  lot_size_acres            numeric(9, 2) check (lot_size_acres >= 0),
  year_built                integer check (year_built between 1700 and 2100),
  property_type             text not null check (
    property_type in ('Single family', 'Townhome', 'Condo', 'Land', 'Multi-family')
  ),
  public_remarks            text not null default '' check (char_length(public_remarks) <= 2000),
  standard_status           agent_listing_status not null default 'Active',
  status_change_timestamp   timestamptz not null default now(),
  virtual_tour_url          text not null default '' check (char_length(virtual_tour_url) <= 500),
  video_url                 text not null default '' check (char_length(video_url) <= 500),
  open_house_date           date,
  open_house_start          time,
  open_house_end            time,
  -- The agent confirmed they hold the seller's written OK and their broker's.
  seller_consent_at         timestamptz not null,
  review                    agent_listing_review not null default 'waiting',
  reviewed_at               timestamptz,
  reviewed_by               uuid references public.profiles (id) on delete set null,
  -- Last time the agent confirmed the home is still for sale (14-day rule).
  confirmed_at              timestamptz not null default now(),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index agent_listings_agent_idx on public.agent_listings (agent_id, created_at desc);
create index agent_listings_town_idx on public.agent_listings (town) where review = 'approved';
create index agent_listings_waiting_idx on public.agent_listings (created_at) where review = 'waiting';

create trigger agent_listings_set_updated_at
  before update on public.agent_listings
  for each row execute function public.set_updated_at();

create table public.agent_listing_photos (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.agent_listings (id) on delete cascade,
  -- Object name in the 'agent-media' bucket: <agent id>/<listing id>/<photo id>.webp
  storage_path text not null,
  width       integer not null check (width > 0),
  height      integer not null check (height > 0),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index agent_listing_photos_listing_idx on public.agent_listing_photos (listing_id, position);

-- -----------------------------------------------------------------------------
-- Guards
-- -----------------------------------------------------------------------------

create or replace function public.guard_agent_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.license_checked_at := null;
    new.license_checked_by := null;
    return new;
  end if;

  if new.license_checked_at is distinct from old.license_checked_at
     or new.license_checked_by is distinct from old.license_checked_by then
    raise exception 'Only Home Hub can mark a license as checked' using errcode = '42501';
  end if;

  -- A new license number or brokerage has to be checked again.
  if new.license_number is distinct from old.license_number
     or new.brokerage is distinct from old.brokerage then
    new.license_checked_at := null;
    new.license_checked_by := null;
  end if;

  return new;
end;
$$;

create trigger agents_guard_privileged_columns
  before insert or update on public.agents
  for each row execute function public.guard_agent_privileged_columns();

create or replace function public.guard_agent_listing_review()
returns trigger
language plpgsql
as $$
declare
  checked boolean;
begin
  if public.is_admin() or public.is_privileged_connection() then
    if new.review = 'approved' and (tg_op = 'INSERT' or old.review is distinct from 'approved') then
      select a.license_checked_at is not null into checked
        from public.agents a where a.id = new.agent_id;
      if not coalesce(checked, false) then
        raise exception 'Check the agent''s license before approving a listing'
          using errcode = '23514';
      end if;
      new.reviewed_at := now();
      new.reviewed_by := auth.uid();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.review      := 'waiting';
    new.reviewed_at := null;
    new.reviewed_by := null;
    return new;
  end if;

  if new.review is distinct from old.review
     or new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by then
    raise exception 'Only Home Hub can approve or remove a listing' using errcode = '42501';
  end if;

  if new.agent_id is distinct from old.agent_id then
    raise exception 'A listing cannot move to another agent' using errcode = '42501';
  end if;

  if new.standard_status is distinct from old.standard_status then
    new.status_change_timestamp := now();
  end if;

  return new;
end;
$$;

create trigger agent_listings_guard_review
  before insert or update on public.agent_listings
  for each row execute function public.guard_agent_listing_review();

-- -----------------------------------------------------------------------------
-- Row-level security
-- -----------------------------------------------------------------------------

alter table public.agents enable row level security;
alter table public.agent_listings enable row level security;
alter table public.agent_listing_photos enable row level security;

-- Agents: you manage your own profile. The public sees an agent once they have
-- an approved listing (their name, brokerage and contact details are printed
-- on it anyway — that is the point of the listing).
create policy "agents read their own profile"
  on public.agents for select
  using (id = auth.uid() or public.is_admin());

create policy "public reads agents with an approved listing"
  on public.agents for select
  using (
    exists (
      select 1 from public.agent_listings l
      where l.agent_id = agents.id and l.review = 'approved'
    )
  );

create policy "users create their own agent profile"
  on public.agents for insert
  with check (id = auth.uid());

create policy "agents update their own profile"
  on public.agents for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy "agents delete their own profile"
  on public.agents for delete
  using (id = auth.uid() or public.is_admin());

-- Listings: owner and admins see everything; the public sees approved ones.
-- Staleness (14 days unconfirmed) and sold-home expiry (30 days) are applied
-- by the app, which needs the raw rows to tell the agent why a listing is
-- hidden.
create policy "agents read their own listings"
  on public.agent_listings for select
  using (agent_id = auth.uid() or public.is_admin());

create policy "public reads approved listings"
  on public.agent_listings for select
  using (review = 'approved');

create policy "agents create their own listings"
  on public.agent_listings for insert
  with check (agent_id = auth.uid() or public.is_admin());

create policy "agents update their own listings"
  on public.agent_listings for update
  using (agent_id = auth.uid() or public.is_admin())
  with check (agent_id = auth.uid() or public.is_admin());

create policy "agents delete their own listings"
  on public.agent_listings for delete
  using (agent_id = auth.uid() or public.is_admin());

-- Photos follow their listing.
create policy "photos are readable with their listing"
  on public.agent_listing_photos for select
  using (
    exists (
      select 1 from public.agent_listings l
      where l.id = agent_listing_photos.listing_id
        and (l.review = 'approved' or l.agent_id = auth.uid() or public.is_admin())
    )
  );

create policy "agents manage photos on their own listings"
  on public.agent_listing_photos for all
  using (
    exists (
      select 1 from public.agent_listings l
      where l.id = agent_listing_photos.listing_id
        and (l.agent_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.agent_listings l
      where l.id = agent_listing_photos.listing_id
        and (l.agent_id = auth.uid() or public.is_admin())
    )
  );

-- -----------------------------------------------------------------------------
-- Storage: listing photos and headshots
--
-- Public bucket: these images exist to be shown on public pages, and the
-- static town pages load them by URL. Object names start with the agent's user
-- id and carry random UUIDs, so a photo on a listing still waiting for review
-- cannot be guessed. Only the owning agent (or an admin) can write.
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agent-media', 'agent-media', true,
  5242880, -- 5 MB; photos are resized to WebP in the browser first
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Storage needs a SELECT policy for API deletes and upserts to find the object;
-- public reads go through the public URL and do not use it.
create policy "agents read their own media objects"
  on storage.objects for select
  using (
    bucket_id = 'agent-media'
    and (public.storage_entity_id(name) = auth.uid() or public.is_admin())
  );

create policy "agents upload their own media"
  on storage.objects for insert
  with check (
    bucket_id = 'agent-media'
    and public.storage_entity_id(name) = auth.uid()
  );

create policy "agents replace their own media"
  on storage.objects for update
  using (bucket_id = 'agent-media' and public.storage_entity_id(name) = auth.uid())
  with check (bucket_id = 'agent-media' and public.storage_entity_id(name) = auth.uid());

create policy "agents delete their own media"
  on storage.objects for delete
  using (
    bucket_id = 'agent-media'
    and (public.storage_entity_id(name) = auth.uid() or public.is_admin())
  );
