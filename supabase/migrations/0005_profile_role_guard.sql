-- =============================================================================
-- Plano Home Hub — close a privilege-escalation hole in profile updates
--
-- 0002 gives a user UPDATE on their own `profiles` row so they can edit their
-- display name, phone and marketing preference. `role` and `status` live on
-- that same row, and a WITH CHECK of `id = auth.uid()` is perfectly happy with
-- `update profiles set role = 'admin' where id = auth.uid()`.
--
-- Postgres RLS has no column-level WITH CHECK, so the row policy cannot express
-- "these columns are off limits". A trigger can.
--
-- Anything gated on `public.is_admin()` was reachable this way: every admin
-- policy, every moderation queue, the credential review state, lead assignment.
-- This is the single most important guard in the schema.
-- =============================================================================

create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only an administrator can change an account role'
      using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    raise exception 'Only an administrator can change an account status'
      using errcode = '42501';
  end if;

  -- The identity of record is `auth.users`. Letting a user rewrite the email
  -- cached here would desynchronise it from the address they actually control,
  -- and `email_verified_at` is a claim only the server may make.
  if new.email is distinct from old.email then
    raise exception 'Change your email address through account settings, not directly'
      using errcode = '42501';
  end if;

  if new.email_verified_at is distinct from old.email_verified_at
     or new.phone_verified_at is distinct from old.phone_verified_at then
    raise exception 'Verification timestamps are set by the server'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger profiles_guard_privileged_columns
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

-- The same reasoning applies to `provider_members`: membership of a business is
-- what `is_provider_member()` trusts, so a user who could insert their own row
-- would grant themselves access to another company's leads and credentials.
-- 0002 already restricts writes to admins, but make the intent explicit and
-- refuse the write at the table as well.
create or replace function public.guard_provider_membership()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.is_admin() or public.is_privileged_connection() then
    return new;
  end if;

  raise exception 'Only an administrator can change provider membership'
    using errcode = '42501';
end;
$$;

create trigger provider_members_guard_writes
  before insert or update or delete on public.provider_members
  for each row execute function public.guard_provider_membership();
