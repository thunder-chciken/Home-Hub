-- =============================================================================
-- Plano Home Hub — fix a broken privilege check that disabled every guard
--
-- THE BUG
--
-- `is_privileged_connection()` was written as:
--
--     select current_user in ('service_role', 'postgres', 'supabase_admin')
--
-- Every guard trigger opens with `if is_admin() or is_privileged_connection()
-- then return new; end if;`, and every one of those triggers is SECURITY
-- DEFINER. Inside a SECURITY DEFINER function, `current_user` is the function's
-- **owner** — `postgres` — not the role that invoked it. So the check returned
-- true for anonymous visitors, homeowners and provider members alike, and each
-- guard returned early without checking anything.
--
-- Every protection built on it was inert:
--   * a provider could set its own application_status to 'approved'
--   * a provider could publish itself and write its own credential review label
--   * any signed-in user could set profiles.role = 'admin', which then unlocked
--     every is_admin() policy in the schema — moderation queues, other people's
--     profiles, lead assignment, the lot
--   * any user could insert themselves into provider_members and inherit
--     another company's leads and credential documents
--
-- Confirmed empirically before writing this migration: a probe function run as
-- an ordinary authenticated user reported current_user = 'postgres' under
-- SECURITY DEFINER, and 'authenticated' without it.
--
-- THE FIX
--
-- Judge the caller by the request's JWT role claim, which PostgREST sets per
-- request and which SECURITY DEFINER does not rewrite. Fall back to
-- `session_user` for connections that carry no JWT at all — psql, the migration
-- runner, the seed script — because `session_user` is likewise unaffected by
-- SECURITY DEFINER. For every PostgREST caller session_user is `authenticator`,
-- so that fallback cannot be reached by anon or authenticated.
--
--   anonymous visitor  jwt role 'anon'          session_user 'authenticator' -> false
--   signed-in user     jwt role 'authenticated' session_user 'authenticator' -> false
--   service-role key   jwt role 'service_role'  session_user 'authenticator' -> true
--   migration / psql   no jwt claims            session_user 'postgres'      -> true
-- =============================================================================

create or replace function public.is_privileged_connection()
returns boolean
language plpgsql
stable
as $$
declare
  claims text;
  claim_role text;
begin
  -- A direct maintenance connection: no PostgREST request context at all.
  -- session_user survives SECURITY DEFINER, unlike current_user.
  if session_user in ('postgres', 'supabase_admin') then
    return true;
  end if;

  claims := current_setting('request.jwt.claims', true);
  if claims is null or claims = '' then
    -- Inside PostgREST but with no claims: treat as untrusted.
    return false;
  end if;

  begin
    claim_role := claims::jsonb ->> 'role';
  exception
    when others then
      -- Unparseable claims are not a reason to grant privilege.
      return false;
  end;

  return claim_role = 'service_role';
end;
$$;

comment on function public.is_privileged_connection() is
  'True only for the service-role key or a direct maintenance connection. Judged by JWT claim and session_user, never current_user — SECURITY DEFINER rewrites current_user to the function owner.';

-- The guard trigger functions do not need SECURITY DEFINER at all: they read
-- only NEW and OLD, and the one thing they look up (`is_admin`) is itself
-- SECURITY DEFINER. Dropping it removes the whole class of mistake rather than
-- just this instance of it, and makes `current_user` meaningful inside them
-- again as a second line of defence.
alter function public.guard_provider_privileged_columns() security invoker;
alter function public.guard_credential_review_columns()   security invoker;
alter function public.guard_lead_assignment_columns()     security invoker;
alter function public.guard_profile_privileged_columns()  security invoker;
alter function public.guard_provider_membership()         security invoker;
