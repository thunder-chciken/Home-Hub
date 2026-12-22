-- =============================================================================
-- Advertiser report events
--
-- WHAT THIS IS FOR
--
-- Sponsored home-service businesses pay a flat monthly fee. Each month we show
-- them how many people saw them and tapped their buttons. That is the whole
-- job, so the table is deliberately flat: one row per tap or view, keyed by
-- slugs that the static town pages already have to hand ("story-remodeling",
-- "broken-arrow"), with no foreign keys to resolve on the hot path.
--
-- WHY IT IS NOT CALLED `ad_events`
--
-- `public.ad_events` already exists (0001) with a different shape: uuid ids,
-- a `placement_id` foreign key and the `ad_event_type` enum, plus the insert
-- and admin-read policies in 0002 and an integration test that relies on
-- them. Re-creating it here would fail, and `if not exists` would silently
-- keep the old columns. This table sits beside it instead; folding the two
-- together is a decision for later, not something a migration should guess.
--
-- PRIVACY
--
-- No IP address, no user id, no cookie, no session key, no user agent. A row
-- says only "someone saw or tapped this business in this town at this time".
-- Rate limiting happens in memory in `/api/track` and is never written down.
--
-- ACCESS
--
-- RLS on with no policies at all, and table privileges revoked: anon and
-- authenticated can neither write nor read. Only server code holding the
-- service-role key (which bypasses RLS) touches it — the beacon route writes,
-- the admin report reads after `requireRole(["admin"])`.
-- =============================================================================

create table public.advertiser_events (
  id          bigint generated always as identity primary key,
  -- Slug of the sponsored business, e.g. 'story-remodeling'.
  business    text not null,
  -- Slug of the town page it was shown on, e.g. 'broken-arrow'.
  town        text not null,
  event       text not null,
  created_at  timestamptz not null default now(),
  constraint advertiser_events_business_slug check (
    char_length(business) between 1 and 80 and business ~ '^[a-z0-9-]+$'
  ),
  constraint advertiser_events_town_slug check (
    char_length(town) between 1 and 80 and town ~ '^[a-z0-9-]+$'
  ),
  constraint advertiser_events_event_kind check (
    event in ('view', 'profile', 'call', 'text', 'website', 'reviews')
  )
);

comment on table public.advertiser_events is
  'One row per view or button tap on a sponsored business. No personal data. Service role only.';

create index advertiser_events_business_created_idx
  on public.advertiser_events (business, created_at);

alter table public.advertiser_events enable row level security;

-- Intentionally no policies. With RLS enabled that denies anon and
-- authenticated everything; the revoke makes the intent explicit.
revoke all on public.advertiser_events from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Monthly counts
--
-- The report needs counts, not rows. Selecting rows through PostgREST would be
-- capped at its row limit and quietly under-count a busy month, so the
-- grouping happens here. A "month" is a calendar month in the market's
-- timezone, so an 11pm tap on the 31st is not filed under the next month.
--
-- SECURITY INVOKER: run as anyone but the service role it reads through RLS,
-- which (with no policies) returns nothing. Execute is also revoked from
-- PUBLIC — Postgres grants it there by default, so revoking from anon and
-- authenticated alone would not be enough.
-- -----------------------------------------------------------------------------

create or replace function public.advertiser_event_counts(
  report_month date,
  report_time_zone text default 'America/Chicago'
)
returns table (business text, town text, event text, events bigint)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select e.business, e.town, e.event, count(*)::bigint
  from public.advertiser_events e
  where e.created_at >= (date_trunc('month', report_month::timestamp) at time zone report_time_zone)
    and e.created_at <  ((date_trunc('month', report_month::timestamp) + interval '1 month')
                          at time zone report_time_zone)
  group by e.business, e.town, e.event;
$$;

revoke all on function public.advertiser_event_counts(date, text) from public, anon, authenticated;
grant execute on function public.advertiser_event_counts(date, text) to service_role;
