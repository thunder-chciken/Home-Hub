-- =============================================================================
-- Provider onboarding: let an applicant submit their own application
--
-- THE PROBLEM
--
-- `guard_provider_privileged_columns` refuses any change to
-- `application_status` by a non-admin. That is right for approval — a business
-- must not approve itself — but it also blocks the one transition an applicant
-- has to be able to make: handing their finished draft to us for review.
--
-- Without this, a provider could fill in an application and then have no way to
-- submit it.
--
-- THE RULE
--
-- An owner or manager may move their own application along exactly two edges:
--
--     draft              -> pending_review     (submitting)
--     changes_requested  -> pending_review     (resubmitting after feedback)
--
-- Everything else stays admin-only: approving, rejecting, requesting changes,
-- publishing, suspending. A provider still cannot approve itself, and the
-- reverse direction is closed too — you cannot pull an application back out of
-- review to edit it quietly while an administrator is looking at it.
-- =============================================================================

/** Membership roles allowed to submit an application on a business's behalf. */
create or replace function public.is_provider_manager(target_provider uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.provider_members pm
    where pm.provider_id = target_provider
      and pm.user_id = auth.uid()
      and pm.member_role in ('owner', 'manager')
  );
$$;

create or replace function public.guard_provider_privileged_columns()
returns trigger
language plpgsql
as $$
declare
  submitting boolean;
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  -- The one transition an applicant owns: handing a draft over for review.
  submitting :=
    new.application_status = 'pending_review'
    and old.application_status in ('draft', 'changes_requested')
    and public.is_provider_manager(new.id);

  if new.application_status is distinct from old.application_status and not submitting then
    raise exception
      'Only an administrator can change a provider''s approval state'
      using errcode = '42501';
  end if;

  -- Submitting must not smuggle anything else through with it.
  if new.publication_status is distinct from old.publication_status
     or new.approved_at        is distinct from old.approved_at
     or new.approved_by        is distinct from old.approved_by
     or new.suspended_at       is distinct from old.suspended_at
     or new.suspension_reason  is distinct from old.suspension_reason
     or new.serves_market_confirmed_at is distinct from old.serves_market_confirmed_at
     or new.slug               is distinct from old.slug
  then
    raise exception
      'Only an administrator can change a provider''s publication or suspension state'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- =============================================================================
-- Review feedback
--
-- "Changes requested" is useless without saying what needs changing, and the
-- applicant has to be able to read it.
-- =============================================================================

alter table public.providers
  add column if not exists review_notes text,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null;

comment on column public.providers.review_notes is
  'Feedback from an administrator, shown to the applicant. Never shown publicly.';

/** Stamp the submission time whenever an application enters review. */
create or replace function public.stamp_provider_submission()
returns trigger
language plpgsql
as $$
begin
  if new.application_status = 'pending_review'
     and old.application_status is distinct from 'pending_review' then
    new.submitted_at := now();
  end if;
  return new;
end;
$$;

create trigger providers_stamp_submission
  before update on public.providers
  for each row execute function public.stamp_provider_submission();

create index providers_review_queue_idx
  on public.providers (submitted_at)
  where application_status = 'pending_review';

-- =============================================================================
-- Credential expiry reminders (spec §22)
--
-- Idempotent: a credential already reminded about within the window is not
-- reminded about again, so running the job twice sends one email.
-- =============================================================================

alter table public.provider_credentials
  add column if not exists expiry_reminded_at timestamptz;

/**
 * Credentials expiring within `days_ahead`, or already expired, that have not
 * been reminded about recently.
 *
 * Returns rather than sends: delivery is the application's job, and keeping the
 * query here means the definition of "expiring soon" lives in one place.
 */
create or replace function public.credentials_needing_expiry_reminder(days_ahead integer default 45)
returns table (
  credential_id uuid,
  provider_id uuid,
  provider_name text,
  credential_type credential_type,
  credential_name text,
  expires_at date,
  already_expired boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.id,
    p.id,
    p.public_name,
    c.credential_type,
    c.name,
    c.expires_at,
    (c.expires_at < current_date)
  from public.provider_credentials c
  join public.providers p on p.id = c.provider_id
  where c.expires_at is not null
    and c.review_status in ('reviewed', 'expired')
    and c.expires_at <= current_date + days_ahead
    and p.publication_status <> 'archived'
    and (c.expiry_reminded_at is null or c.expiry_reminded_at < now() - interval '30 days')
  order by c.expires_at;
$$;

/**
 * Mark reviewed credentials whose date has passed as expired.
 *
 * The public label goes with it: a sentence saying "reviewed through June 2027"
 * must stop being displayed once June 2027 is behind us, or the site is making
 * a claim that is no longer true.
 */
create or replace function public.expire_lapsed_credentials()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  update public.provider_credentials
     set review_status = 'expired',
         public_label = null
   where review_status = 'reviewed'
     and expires_at is not null
     and expires_at < current_date;

  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke all on function public.credentials_needing_expiry_reminder(integer) from anon, authenticated;
revoke all on function public.expire_lapsed_credentials() from anon, authenticated;
