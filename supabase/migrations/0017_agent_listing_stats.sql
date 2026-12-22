-- =============================================================================
-- Home Hub — listing stats for agents ("Search Console for your listings")
--
-- Per listing, per day (America/Chicago):
--   impressions  the listing's card was shown on a town page
--   views        someone opened the listing page
--   calls/texts/emails  taps on the contact buttons
--
-- One row per listing per day, incremented in place: small, fast to chart,
-- and it holds no personal data at all — no IP, no cookie, no user id. The
-- beacon route (/api/listing-track) is the only writer, through the service
-- role. Agents read their own listings' rows; admins read everything.
-- =============================================================================

create table public.agent_listing_daily (
  listing_id   uuid not null references public.agent_listings (id) on delete cascade,
  day          date not null,
  impressions  integer not null default 0,
  views        integer not null default 0,
  calls        integer not null default 0,
  texts        integer not null default 0,
  emails       integer not null default 0,
  primary key (listing_id, day)
);

comment on table public.agent_listing_daily is
  'Daily counters per agent listing. No personal data. Written only by record_listing_event().';

alter table public.agent_listing_daily enable row level security;

create policy "agents read stats for their own listings"
  on public.agent_listing_daily for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.agent_listings l
      where l.id = agent_listing_daily.listing_id and l.agent_id = auth.uid()
    )
  );

revoke insert, update, delete on public.agent_listing_daily from anon, authenticated;

-- Adds one to a counter. Only approved listings count: a listing nobody can
-- see yet has no audience to measure.
create or replace function public.record_listing_event(p_listing uuid, p_event text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  today date := (now() at time zone 'America/Chicago')::date;
begin
  if p_event not in ('impression', 'view', 'call', 'text', 'email') then
    raise exception 'unknown event %', p_event using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.agent_listings where id = p_listing and review = 'approved'
  ) then
    return;
  end if;

  insert into public.agent_listing_daily as d (listing_id, day,
    impressions, views, calls, texts, emails)
  values (p_listing, today,
    (p_event = 'impression')::int, (p_event = 'view')::int, (p_event = 'call')::int,
    (p_event = 'text')::int, (p_event = 'email')::int)
  on conflict (listing_id, day) do update set
    impressions = d.impressions + excluded.impressions,
    views       = d.views + excluded.views,
    calls       = d.calls + excluded.calls,
    texts       = d.texts + excluded.texts,
    emails      = d.emails + excluded.emails;
end;
$$;

revoke all on function public.record_listing_event(uuid, text) from public, anon, authenticated;
grant execute on function public.record_listing_event(uuid, text) to service_role;
