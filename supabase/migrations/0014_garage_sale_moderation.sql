-- =============================================================================
-- Garage-sale moderation
--
-- THE PROBLEM
--
-- "posters update their own sales" is an unrestricted UPDATE policy. Row-level
-- security decides *which row* you may write; it says nothing about *which
-- columns*. So today a poster can run
--
--     update garage_sales set status = 'published' where id = <their own>
--
-- and put a listing straight onto the public map without anybody reading it.
-- This is the same shape as the profile role-escalation fixed in 0005 and the
-- provider self-approval fixed in 0012: the policy was written thinking about
-- ownership, and privilege slipped through underneath it.
--
-- It matters more here than usual, because a published garage sale eventually
-- publishes a home address.
--
-- THE RULE
--
-- A poster owns exactly two transitions on their own listing:
--
--     draft            -> pending_review     (submitting it for review)
--     anything         -> canceled           (pulling it, always allowed)
--
-- Publishing, rejecting and un-cancelling stay with an administrator, along
-- with every column that records a moderation decision. Coordinates may only be
-- cleared, never set: geocoding happens on approval, and a poster who could
-- write a latitude could put their pin anywhere.
-- =============================================================================

alter table public.garage_sales
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_notes text,
  -- Who to write to about this listing. Private, and distinct from
  -- `public_contact`, which is what the poster chose to print on the page. An
  -- anonymous poster has no account, so without this there would be no way to
  -- tell them their sale was approved.
  add column if not exists contact_name text,
  add column if not exists contact_email citext;

create index if not exists garage_sales_contact_idx
  on public.garage_sales (contact_email, created_at desc);

comment on column public.garage_sales.review_notes is
  'Internal note from the reviewer. rejection_reason is what the poster is told.';
comment on column public.garage_sales.contact_email is
  'Private. Never selected by public_garage_sale_listings; public_contact is the published one.';

create or replace function public.guard_garage_sale_privileged_columns()
returns trigger
language plpgsql
as $$
declare
  submitting boolean;
  canceling  boolean;
begin
  -- `is_privileged_connection()` — not `current_user`. Inside a SECURITY
  -- DEFINER function `current_user` is the function owner, which made an
  -- earlier version of this guard inert for every caller (see 0006).
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  submitting := new.status = 'pending_review' and old.status = 'draft';
  canceling  := new.status = 'canceled';

  if new.status is distinct from old.status and not (submitting or canceling) then
    raise exception
      'Only an administrator can publish or reject a garage sale'
      using errcode = '42501';
  end if;

  if new.published_at     is distinct from old.published_at
     or new.expired_at    is distinct from old.expired_at
     or new.moderated_by  is distinct from old.moderated_by
     or new.rejection_reason is distinct from old.rejection_reason
     or new.review_notes  is distinct from old.review_notes
     or new.reviewed_at   is distinct from old.reviewed_at
     or new.is_demo       is distinct from old.is_demo
     or new.slug          is distinct from old.slug
     or new.owner_id      is distinct from old.owner_id
  then
    raise exception
      'Only an administrator can change a garage sale''s moderation record'
      using errcode = '42501';
  end if;

  -- Coordinates: clearing is fine (cancelling erases them), setting is not.
  if (new.exact_latitude   is not null and new.exact_latitude   is distinct from old.exact_latitude)
     or (new.exact_longitude  is not null and new.exact_longitude  is distinct from old.exact_longitude)
     or (new.public_latitude  is not null and new.public_latitude  is distinct from old.public_latitude)
     or (new.public_longitude is not null and new.public_longitude is distinct from old.public_longitude)
  then
    raise exception
      'Coordinates are set when a listing is approved, not by the poster'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger garage_sales_guard_privileged_columns
  before update on public.garage_sales
  for each row execute function public.guard_garage_sale_privileged_columns();

-- =============================================================================
-- Public coordinates are derived, never supplied
--
-- The published pin is the exact one rounded to two decimal places — roughly a
-- kilometre. Three would be about 110 metres, which on most streets identifies
-- the house, so it is not an option.
--
-- Doing it here rather than in the application means the rounding cannot be
-- skipped by a future caller who writes `exact_latitude` and forgets the rest.
-- The precise value never leaves the base table before the reveal time, because
-- `public_garage_sale_listings` chooses between the two pairs in SQL.
--
-- Rounding, not random jitter: the pin does not wander between page loads, and
-- it cannot be averaged back to the true location across repeated reads.
-- =============================================================================

create or replace function public.derive_public_sale_coordinates()
returns trigger
language plpgsql
as $$
begin
  if new.exact_latitude is null or new.exact_longitude is null then
    new.public_latitude  := null;
    new.public_longitude := null;
  else
    new.public_latitude  := round(new.exact_latitude::numeric,  2);
    new.public_longitude := round(new.exact_longitude::numeric, 2);
  end if;
  return new;
end;
$$;

create trigger garage_sales_derive_public_coordinates
  before insert or update of exact_latitude, exact_longitude on public.garage_sales
  for each row execute function public.derive_public_sale_coordinates();

-- Bring existing rows in line with the rule that now enforces it.
update public.garage_sales
   set exact_latitude = exact_latitude
 where exact_latitude is not null;

-- =============================================================================
-- Stamps and the review queue
-- =============================================================================

create or replace function public.stamp_garage_sale_submission()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'pending_review' and old.status is distinct from 'pending_review' then
    new.submitted_at := now();
  end if;
  return new;
end;
$$;

create trigger garage_sales_stamp_submission
  before update on public.garage_sales
  for each row execute function public.stamp_garage_sale_submission();

create index if not exists garage_sales_review_queue_idx
  on public.garage_sales (submitted_at)
  where status = 'pending_review';

-- =============================================================================
-- Expiry erases the address
--
-- `expire_finished_garage_sales()` already moves a finished sale out of the
-- public view. It left the street address sitting in the table indefinitely,
-- which is data we have no further use for. A sale that is over should stop
-- being a record of where somebody lives.
-- =============================================================================

create or replace function public.expire_finished_garage_sales()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  update public.garage_sales
     set status = 'expired',
         expired_at = now(),
         address_line1 = '',
         address_line2 = null,
         exact_latitude = null,
         exact_longitude = null
   where status = 'published'
     and end_at <= now();

  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke all on function public.expire_finished_garage_sales() from anon, authenticated;

comment on function public.expire_finished_garage_sales() is
  'Retires finished sales and erases the address with them. Safe to run repeatedly.';
