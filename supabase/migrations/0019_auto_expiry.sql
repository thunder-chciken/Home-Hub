-- =============================================================================
-- Auto-expiry for garage sales and agent listings (Dec 2026, Matt)
--
-- Garage sales
--   * A sale can run for at most 14 days (same hours each day). The form and
--     the server action refuse longer ones; this check is the floor under them.
--   * The public view already hides a sale the moment it ends. The daily
--     clean-up job (app/api/cron/cleanup) deletes the record, photos and all,
--     7 days after the last day.
--
-- Agent listings
--   * A listing runs 180 days (about six months, the usual length of a listing
--     agreement), counted from when it was posted.
--   * The clean-up job emails the agent 14 days before that and stamps
--     expiry_notice_at so they get one notice, not fourteen.
--   * "Keep it up" in the agent's dashboard pushes expires_at out to 180 days
--     from today. Agents can never set it further than that; this trigger
--     clamps it.
--   * On the day it lapses, the job deletes the listing and its photos.
-- =============================================================================

alter table public.garage_sales
  add constraint garage_sales_max_14_days
  check (end_at <= start_at + interval '14 days');

alter table public.agent_listings
  add column expires_at timestamptz not null default (now() + interval '180 days'),
  add column expiry_notice_at timestamptz;

-- Existing listings: six months from when they were posted.
update public.agent_listings set expires_at = created_at + interval '180 days';

create index agent_listings_expires_idx on public.agent_listings (expires_at);

create or replace function public.guard_agent_listing_expiry()
returns trigger
language plpgsql
as $$
declare
  ceiling timestamptz := now() + interval '180 days';
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.expires_at := ceiling;
    new.expiry_notice_at := null;
    return new;
  end if;

  if new.expires_at is distinct from old.expires_at then
    -- Renewing: never more than six months from today, never backwards.
    new.expires_at := least(greatest(new.expires_at, old.expires_at), ceiling);
    new.expiry_notice_at := null;
  elsif new.expiry_notice_at is distinct from old.expiry_notice_at then
    new.expiry_notice_at := old.expiry_notice_at;
  end if;

  return new;
end;
$$;

create trigger agent_listings_guard_expiry
  before insert or update on public.agent_listings
  for each row execute function public.guard_agent_listing_expiry();
