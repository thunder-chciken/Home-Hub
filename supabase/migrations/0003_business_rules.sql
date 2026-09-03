-- =============================================================================
-- Plano Home Hub — business rules enforced in the database
--
-- Everything here is a rule that must hold even when the application is wrong,
-- and even for server-side code holding the service-role key (which bypasses
-- RLS but not triggers or constraints).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A profile row for every auth user
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    -- Role is never taken from user-supplied signup metadata. Everyone starts
    -- as a homeowner; becoming a provider member or an admin is a separate,
    -- privileged action.
    'homeowner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- A provider cannot approve, publish or un-suspend itself
--
-- RLS lets a provider member update its own row so it can edit its profile.
-- This trigger is what stops that same policy being used to set
-- application_status = 'approved'.
-- -----------------------------------------------------------------------------

create or replace function public.guard_provider_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if new.application_status is distinct from old.application_status
     or new.publication_status is distinct from old.publication_status
     or new.approved_at        is distinct from old.approved_at
     or new.approved_by        is distinct from old.approved_by
     or new.suspended_at       is distinct from old.suspended_at
     or new.suspension_reason  is distinct from old.suspension_reason
     or new.serves_market_confirmed_at is distinct from old.serves_market_confirmed_at
     or new.slug               is distinct from old.slug
  then
    raise exception
      'Only an administrator can change a provider''s approval, publication or suspension state'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger providers_guard_privileged_columns
  before update on public.providers
  for each row execute function public.guard_provider_privileged_columns();

-- Likewise for credentials: a provider supplies documents; only an admin
-- decides what was reviewed and what the public sentence says.
create or replace function public.guard_credential_review_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.review_status <> 'submitted' or new.public_label is not null
       or new.reviewed_at is not null or new.reviewed_by is not null then
      raise exception 'Only an administrator can set credential review state'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.review_status is distinct from old.review_status
     or new.public_label is distinct from old.public_label
     or new.reviewed_at  is distinct from old.reviewed_at
     or new.reviewed_by  is distinct from old.reviewed_by
     or new.review_notes is distinct from old.review_notes
  then
    raise exception 'Only an administrator can set credential review state'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger provider_credentials_guard_review
  before insert or update on public.provider_credentials
  for each row execute function public.guard_credential_review_columns();

-- -----------------------------------------------------------------------------
-- No more than three active providers per request
--
-- "Active" excludes declined, lost and closed: a provider that has bowed out
-- frees the slot. The assignment row itself is never deleted, so the record of
-- who was given access — and why — survives (spec §9.1, §9.3).
-- -----------------------------------------------------------------------------

create or replace function public.active_lead_statuses()
returns lead_status[]
language sql
immutable
as $$
  select array['assigned', 'viewed', 'accepted', 'contacted', 'won']::lead_status[];
$$;

create or replace function public.enforce_max_lead_assignments()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  active_count integer;
begin
  if not (new.status = any (public.active_lead_statuses())) then
    return new;
  end if;

  select count(*)
    into active_count
  from public.lead_assignments la
  where la.request_id = new.request_id
    and la.id <> new.id
    and la.status = any (public.active_lead_statuses());

  if active_count >= 3 then
    raise exception
      'A service request may not be shared with more than three providers at once'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger lead_assignments_enforce_max
  before insert or update on public.lead_assignments
  for each row execute function public.enforce_max_lead_assignments();

-- A provider may progress its own lead. It may not move it to another
-- business, point it at a different request, or rewrite who assigned it.
create or replace function public.guard_lead_assignment_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if new.request_id  is distinct from old.request_id
     or new.provider_id is distinct from old.provider_id
     or new.assigned_by is distinct from old.assigned_by
     or new.assigned_at is distinct from old.assigned_at
     or new.assignment_reason is distinct from old.assignment_reason
  then
    raise exception 'Only an administrator can reassign a lead'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger lead_assignments_guard_columns
  before update on public.lead_assignments
  for each row execute function public.guard_lead_assignment_columns();

-- -----------------------------------------------------------------------------
-- Sponsored placement eligibility
--
-- Payment never overrides approval, and never buys a category the business
-- does not actually work in (spec §9.3, §9.5).
-- -----------------------------------------------------------------------------

create or replace function public.enforce_placement_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  provider_ok boolean;
  offers_category boolean;
  active_count integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select (p.application_status = 'approved' and p.publication_status = 'published')
    into provider_ok
  from public.providers p
  where p.id = new.provider_id;

  if not coalesce(provider_ok, false) then
    raise exception
      'A sponsored placement requires an approved, published provider'
      using errcode = '23514';
  end if;

  select exists (
    select 1 from public.provider_services ps
    where ps.provider_id = new.provider_id and ps.category_id = new.category_id
  ) into offers_category;

  if not offers_category then
    raise exception
      'A provider cannot sponsor a category it does not offer'
      using errcode = '23514';
  end if;

  select count(*)
    into active_count
  from public.sponsored_placements sp
  where sp.category_id = new.category_id
    and sp.id <> new.id
    and sp.status = 'active';

  if active_count >= 5 then
    raise exception
      'A category may have at most five active sponsored placements'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger sponsored_placements_enforce_eligibility
  before insert or update on public.sponsored_placements
  for each row execute function public.enforce_placement_eligibility();

-- -----------------------------------------------------------------------------
-- Review eligibility
--
-- A review requires a completed request that this homeowner owned and that
-- this provider was actually assigned to (spec §9.6). Enforced by trigger, so
-- it holds for service-role writes as well as for end users.
-- -----------------------------------------------------------------------------

create or replace function public.enforce_review_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  eligible boolean;
begin
  select exists (
    select 1
    from public.service_requests r
    join public.lead_assignments la
      on la.request_id = r.id and la.provider_id = new.provider_id
    where r.id = new.request_id
      and r.homeowner_id = new.homeowner_id
      and r.status = 'completed'
  ) into eligible;

  if not eligible then
    raise exception
      'A review requires a completed request that this provider was assigned to'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger reviews_enforce_eligibility
  before insert on public.reviews
  for each row execute function public.enforce_review_eligibility();

-- -----------------------------------------------------------------------------
-- Locality: a service request and a garage sale must be at a residential
-- address in the active market (spec §14).
-- -----------------------------------------------------------------------------

create or replace function public.is_serviceable_zip(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.locality_zip_codes z
    join public.localities l on l.id = z.locality_id
    where z.zip_code = candidate
      and z.is_residential
      and l.is_active
  );
$$;

create or replace function public.enforce_serviceable_zip()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_serviceable_zip(new.zip_code) then
    raise exception 'ZIP code % is outside the active service area', new.zip_code
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger service_requests_enforce_zip
  before insert or update of zip_code on public.service_requests
  for each row execute function public.enforce_serviceable_zip();

create trigger garage_sales_enforce_zip
  before insert or update of zip_code on public.garage_sales
  for each row execute function public.enforce_serviceable_zip();

-- =============================================================================
-- Scheduled-job routines (spec §22)
--
-- Every one of these is idempotent: running it twice is indistinguishable from
-- running it once. They are invoked by authenticated cron endpoints, never by
-- an end user.
-- =============================================================================

-- Expire finished sales and strip their exact location. The public view already
-- hides both once `end_at` passes, so this is defence in depth rather than the
-- only guard — a missed cron run cannot expose an address.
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
     set status          = 'expired',
         expired_at      = coalesce(expired_at, now()),
         address_line1   = '',
         address_line2   = null,
         exact_latitude  = null,
         exact_longitude = null
   where status = 'published'
     and end_at <= now();

  get diagnostics affected = row_count;
  return affected;
end;
$$;

comment on function public.expire_finished_garage_sales() is
  'Marks finished sales expired and erases the exact address. Idempotent.';

create or replace function public.sync_sponsored_placements()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  update public.sponsored_placements
     set status = 'expired'
   where status = 'active'
     and ends_at is not null
     and ends_at <= now();
  get diagnostics affected = row_count;

  update public.sponsored_placements
     set status = 'active'
   where status = 'reserved'
     and starts_at <= now()
     and (ends_at is null or ends_at > now());

  return affected;
end;
$$;

create or replace function public.purge_expired_verification_tokens()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  delete from public.verification_tokens
   where expires_at < now() - interval '7 days'
      or consumed_at < now() - interval '7 days';
  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- These are called only by server-side code holding the service-role key.
revoke all on function public.expire_finished_garage_sales() from anon, authenticated;
revoke all on function public.sync_sponsored_placements() from anon, authenticated;
revoke all on function public.purge_expired_verification_tokens() from anon, authenticated;
