-- Business panel (Dec 2026): home service companies sign up, pick a plan,
-- and see their stats. One business per account (id = the owner's profile).
--
-- * A business is hidden until Home Hub approves it (review = 'approved').
--   Only an admin can approve or remove; the owner can never set it.
-- * `plan` is the plan the business chose. No payment is taken here: the
--   price is confirmed in writing before any charge.
-- * `slug` is the key used by the anonymous advertiser beacon
--   (advertiser_events.business). It is fixed once created so stats never
--   split across two keys.

create type pro_plan as enum ('basic', 'featured', 'spotlight');
create type pro_review as enum ('waiting', 'approved', 'removed');

create table public.pro_businesses (
  id              uuid primary key references public.profiles (id) on delete cascade,
  slug            text   not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  name            text   not null check (char_length(name) between 1 and 120),
  trade           text   not null check (char_length(trade) between 2 and 60),
  phone           text   not null check (char_length(phone) between 7 and 40),
  email           citext not null,
  website         text   not null default '' check (char_length(website) <= 300),
  google_url      text   not null default '' check (char_length(google_url) <= 500),
  description     text   not null default '' check (char_length(description) <= 600),
  services        text[] not null default '{}' check (cardinality(services) <= 20),
  towns           text[] not null check (cardinality(towns) between 1 and 30),
  license_number  text   not null default '' check (char_length(license_number) <= 60),
  insured         boolean not null default false,
  ad_path         text,
  logo_path       text,
  plan            pro_plan   not null default 'basic',
  review          pro_review not null default 'waiting',
  reviewed_at     timestamptz,
  reviewed_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index pro_businesses_review_idx on public.pro_businesses (review, created_at);
create index pro_businesses_towns_idx on public.pro_businesses using gin (towns)
  where review = 'approved';

create trigger pro_businesses_set_updated_at
  before update on public.pro_businesses
  for each row execute function public.set_updated_at();

-- Owners can't approve themselves or change their stats key.
create or replace function public.guard_pro_business()
returns trigger
language plpgsql
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    if new.review is distinct from 'waiting'
       and (tg_op = 'INSERT' or old.review is distinct from new.review) then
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
    raise exception 'Only Home Hub can approve or remove a business' using errcode = '42501';
  end if;
  if new.slug is distinct from old.slug then
    raise exception 'The business key cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger pro_businesses_guard
  before insert or update on public.pro_businesses
  for each row execute function public.guard_pro_business();

alter table public.pro_businesses enable row level security;

create policy "owners read their own business"
  on public.pro_businesses for select
  using (id = auth.uid() or public.is_admin());

create policy "public reads approved businesses"
  on public.pro_businesses for select
  using (review = 'approved');

create policy "users create their own business"
  on public.pro_businesses for insert
  with check (id = auth.uid());

create policy "owners update their own business"
  on public.pro_businesses for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy "owners delete their own business"
  on public.pro_businesses for delete
  using (id = auth.uid() or public.is_admin());

-- Ad photos and logos: public bucket, <owner id>/<file>.webp
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pro-media', 'pro-media', true,
  5242880,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "pros read their own media objects"
  on storage.objects for select
  using (
    bucket_id = 'pro-media'
    and (public.storage_entity_id(name) = auth.uid() or public.is_admin())
  );

create policy "pros upload their own media"
  on storage.objects for insert
  with check (bucket_id = 'pro-media' and public.storage_entity_id(name) = auth.uid());

create policy "pros replace their own media"
  on storage.objects for update
  using (bucket_id = 'pro-media' and public.storage_entity_id(name) = auth.uid())
  with check (bucket_id = 'pro-media' and public.storage_entity_id(name) = auth.uid());

create policy "pros delete their own media"
  on storage.objects for delete
  using (
    bucket_id = 'pro-media'
    and (public.storage_entity_id(name) = auth.uid() or public.is_admin())
  );

-- Daily counts for one business from the anonymous advertiser beacon.
-- Owner or admin only; advertiser_events itself stays service-role only.
create or replace function public.pro_business_daily(p_business uuid, p_from date)
returns table (day date, event text, n bigint)
language sql
stable
security definer
set search_path = public
as $$
  select (e.created_at at time zone 'America/Chicago')::date as day,
         e.event,
         count(*) as n
    from public.advertiser_events e
    join public.pro_businesses b on b.slug = e.business
   where b.id = p_business
     and (b.id = auth.uid() or public.is_admin())
     and e.created_at >= (p_from::timestamp at time zone 'America/Chicago')
   group by 1, 2
   order by 1;
$$;

revoke all on function public.pro_business_daily(uuid, date) from public, anon;
grant execute on function public.pro_business_daily(uuid, date) to authenticated;
