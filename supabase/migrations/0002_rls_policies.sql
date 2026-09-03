-- =============================================================================
-- Plano Home Hub — authorization
--
-- Row Level Security is the real boundary for every piece of user-owned data
-- (spec §13). A hidden button is not authorization; these policies are.
--
-- Three rules shape everything below:
--
--   1. A provider can only ever read a service request that was explicitly
--      assigned to it. There is no policy anywhere that grants a provider
--      access to the general queue.
--   2. Private columns are not merely unselected by the application — for the
--      anonymous role they are unreachable. Public access to providers and
--      garage sales goes through narrow views that do not contain the private
--      columns at all, so a widened `select *` cannot leak an address or a
--      credential document path.
--   3. A provider cannot approve itself, publish itself, or activate its own
--      sponsored placement. Those transitions are admin-only, enforced by
--      trigger as well as by policy.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper predicates
--
-- SECURITY DEFINER so they can read `profiles` and `provider_members` without
-- recursing through the very policies that call them. search_path is pinned so
-- the function body cannot be redirected by a caller-set search_path.
-- -----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;

comment on function public.is_admin() is
  'True when the current end user is an active administrator.';

-- Trusted server-side contexts: the service-role key and direct maintenance
-- connections. These bypass RLS anyway; the helper exists so business-rule
-- triggers can tell "an admin did this" from "a provider tried to".
create or replace function public.is_privileged_connection()
returns boolean
language sql
stable
as $$
  select current_user in ('service_role', 'postgres', 'supabase_admin');
$$;

create or replace function public.current_user_provider_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select pm.provider_id
  from public.provider_members pm
  where pm.user_id = auth.uid();
$$;

create or replace function public.is_provider_member(target_provider uuid)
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
  );
$$;

-- The single gate for provider access to a homeowner's request.
create or replace function public.has_lead_access(target_request uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.lead_assignments la
    join public.provider_members pm on pm.provider_id = la.provider_id
    where la.request_id = target_request
      and pm.user_id = auth.uid()
  );
$$;

comment on function public.has_lead_access(uuid) is
  'True only when the current user belongs to a provider that was explicitly assigned this request.';

-- -----------------------------------------------------------------------------
-- Locality — public reference data, admin-managed
-- -----------------------------------------------------------------------------

create policy "localities are readable by anyone"
  on public.localities for select using (is_active);
create policy "localities are managed by admins"
  on public.localities for all using (public.is_admin()) with check (public.is_admin());

create policy "locality zips are readable by anyone"
  on public.locality_zip_codes for select using (true);
create policy "locality zips are managed by admins"
  on public.locality_zip_codes for all using (public.is_admin()) with check (public.is_admin());

create policy "locality neighborhoods are readable by anyone"
  on public.locality_neighborhoods for select using (is_active);
create policy "locality neighborhoods are managed by admins"
  on public.locality_neighborhoods for all
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Profiles — a user sees themselves; admins see everyone
-- -----------------------------------------------------------------------------

create policy "users read their own profile"
  on public.profiles for select using (id = auth.uid() or public.is_admin());

create policy "users update their own profile"
  on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

create policy "admins manage profiles"
  on public.profiles for all using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Service categories — public reference data
-- -----------------------------------------------------------------------------

create policy "active categories are readable by anyone"
  on public.service_categories for select using (is_active or public.is_admin());
create policy "categories are managed by admins"
  on public.service_categories for all
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Providers
--
-- Note there is no anonymous SELECT policy on `public.providers`: the private
-- business address lives on that table. Anonymous reads go through the
-- `public_providers` view defined at the end of this file.
-- -----------------------------------------------------------------------------

create policy "provider members read their own business"
  on public.providers for select
  using (public.is_provider_member(id) or public.is_admin());

create policy "provider members update their own business"
  on public.providers for update
  using (public.is_provider_member(id)) with check (public.is_provider_member(id));

create policy "admins manage providers"
  on public.providers for all using (public.is_admin()) with check (public.is_admin());

create policy "provider members read their own memberships"
  on public.provider_members for select
  using (user_id = auth.uid() or public.is_provider_member(provider_id) or public.is_admin());
create policy "admins manage memberships"
  on public.provider_members for all
  using (public.is_admin()) with check (public.is_admin());

create policy "provider services follow the business"
  on public.provider_services for select
  using (public.is_provider_member(provider_id) or public.is_admin());
create policy "provider members manage their own services"
  on public.provider_services for all
  using (public.is_provider_member(provider_id) or public.is_admin())
  with check (public.is_provider_member(provider_id) or public.is_admin());

create policy "provider service areas follow the business"
  on public.provider_service_areas for select
  using (public.is_provider_member(provider_id) or public.is_admin());
create policy "provider members manage their own service areas"
  on public.provider_service_areas for all
  using (public.is_provider_member(provider_id) or public.is_admin())
  with check (public.is_provider_member(provider_id) or public.is_admin());

create policy "provider media follows the business"
  on public.provider_media for select
  using (public.is_provider_member(provider_id) or public.is_admin());
create policy "provider members manage their own media"
  on public.provider_media for all
  using (public.is_provider_member(provider_id) or public.is_admin())
  with check (public.is_provider_member(provider_id) or public.is_admin());

-- Credential documents. There is deliberately no public read path to this
-- table at all — not even for reviewed credentials. The public sees only the
-- `public_label` sentence, through the `public_provider_credentials` view.
create policy "credentials are visible to their owner and admins"
  on public.provider_credentials for select
  using (public.is_provider_member(provider_id) or public.is_admin());

create policy "provider members submit their own credentials"
  on public.provider_credentials for insert
  with check (public.is_provider_member(provider_id));

create policy "provider members update their own credentials"
  on public.provider_credentials for update
  using (public.is_provider_member(provider_id))
  with check (public.is_provider_member(provider_id));

create policy "admins manage credentials"
  on public.provider_credentials for all
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Service requests — the strictest boundary in the product
-- -----------------------------------------------------------------------------

create policy "homeowners read their own requests"
  on public.service_requests for select
  using (
    homeowner_id = auth.uid()
    or public.has_lead_access(id)
    or public.is_admin()
  );

create policy "homeowners create their own requests"
  on public.service_requests for insert
  with check (homeowner_id = auth.uid());

create policy "homeowners update their own requests"
  on public.service_requests for update
  using (homeowner_id = auth.uid()) with check (homeowner_id = auth.uid());

create policy "admins manage requests"
  on public.service_requests for all
  using (public.is_admin()) with check (public.is_admin());

-- Photos inherit exactly the access rules of the request they belong to.
create policy "request media follows the request"
  on public.service_request_media for select
  using (
    exists (
      select 1 from public.service_requests r
      where r.id = request_id
        and (r.homeowner_id = auth.uid() or public.has_lead_access(r.id) or public.is_admin())
    )
  );

create policy "homeowners attach media to their own requests"
  on public.service_request_media for insert
  with check (
    exists (
      select 1 from public.service_requests r
      where r.id = request_id and r.homeowner_id = auth.uid()
    )
  );

create policy "homeowners remove media from their own requests"
  on public.service_request_media for delete
  using (
    exists (
      select 1 from public.service_requests r
      where r.id = request_id and r.homeowner_id = auth.uid()
    )
  );

create policy "admins manage request media"
  on public.service_request_media for all
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Lead assignments
--
-- Providers may read and progress their own leads. They may not create one:
-- assignment is an administrator's decision (spec §9.3).
-- -----------------------------------------------------------------------------

create policy "assignments are visible to the provider and the homeowner"
  on public.lead_assignments for select
  using (
    public.is_provider_member(provider_id)
    or public.is_admin()
    or exists (
      select 1 from public.service_requests r
      where r.id = request_id and r.homeowner_id = auth.uid()
    )
  );

create policy "providers progress their own leads"
  on public.lead_assignments for update
  using (public.is_provider_member(provider_id))
  with check (public.is_provider_member(provider_id));

create policy "admins manage assignments"
  on public.lead_assignments for all
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Reviews
-- -----------------------------------------------------------------------------

create policy "published reviews are readable by anyone"
  on public.reviews for select
  using (
    status = 'published'
    or homeowner_id = auth.uid()
    or public.is_provider_member(provider_id)
    or public.is_admin()
  );

-- Eligibility (a completed request the homeowner owns) is enforced by trigger
-- as well, so the rule holds for service-role writes too.
create policy "homeowners write their own reviews"
  on public.reviews for insert
  with check (homeowner_id = auth.uid());

create policy "homeowners edit their own pending reviews"
  on public.reviews for update
  using (homeowner_id = auth.uid() and status = 'pending')
  with check (homeowner_id = auth.uid());

create policy "providers respond to reviews about them"
  on public.reviews for update
  using (public.is_provider_member(provider_id))
  with check (public.is_provider_member(provider_id));

create policy "admins moderate reviews"
  on public.reviews for all using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Saved items — strictly the owner's own
-- -----------------------------------------------------------------------------

create policy "users manage their own saved providers"
  on public.saved_providers for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "users manage their own saved sales"
  on public.saved_garage_sales for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Garage sales
--
-- As with providers, there is no anonymous SELECT policy on the base table:
-- it holds the exact address and exact coordinates. Public reads go through
-- the `public_garage_sales` view, which does not contain those columns.
-- -----------------------------------------------------------------------------

create policy "garage sale categories are readable by anyone"
  on public.garage_sale_categories for select using (is_active);
create policy "admins manage garage sale categories"
  on public.garage_sale_categories for all
  using (public.is_admin()) with check (public.is_admin());

create policy "posters read their own sales"
  on public.garage_sales for select
  using (owner_id = auth.uid() or public.is_admin());

create policy "posters create their own sales"
  on public.garage_sales for insert with check (owner_id = auth.uid());

create policy "posters update their own sales"
  on public.garage_sales for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "admins moderate garage sales"
  on public.garage_sales for all
  using (public.is_admin()) with check (public.is_admin());

-- Photos carry no address, so they can be read publicly once approved — but
-- only while the sale is published and has not ended.
create policy "approved media of live sales is readable by anyone"
  on public.garage_sale_media for select
  using (
    (
      moderation_status = 'approved'
      and exists (
        select 1 from public.garage_sales s
        where s.id = garage_sale_id and s.status = 'published' and s.end_at > now()
      )
    )
    or exists (
      select 1 from public.garage_sales s
      where s.id = garage_sale_id and s.owner_id = auth.uid()
    )
    or public.is_admin()
  );

create policy "posters manage their own sale media"
  on public.garage_sale_media for all
  using (
    exists (select 1 from public.garage_sales s where s.id = garage_sale_id and s.owner_id = auth.uid())
    or public.is_admin()
  )
  with check (
    exists (select 1 from public.garage_sales s where s.id = garage_sale_id and s.owner_id = auth.uid())
    or public.is_admin()
  );

create policy "sale category links are readable by anyone"
  on public.garage_sale_category_links for select using (true);
create policy "posters manage their own sale category links"
  on public.garage_sale_category_links for all
  using (
    exists (select 1 from public.garage_sales s where s.id = garage_sale_id and s.owner_id = auth.uid())
    or public.is_admin()
  )
  with check (
    exists (select 1 from public.garage_sales s where s.id = garage_sale_id and s.owner_id = auth.uid())
    or public.is_admin()
  );

-- -----------------------------------------------------------------------------
-- Advertising and billing
-- -----------------------------------------------------------------------------

create policy "active plans are readable by anyone"
  on public.plans for select using (is_active or public.is_admin());
create policy "admins manage plans"
  on public.plans for all using (public.is_admin()) with check (public.is_admin());

create policy "providers read their own subscription"
  on public.provider_subscriptions for select
  using (public.is_provider_member(provider_id) or public.is_admin());
create policy "admins manage subscriptions"
  on public.provider_subscriptions for all
  using (public.is_admin()) with check (public.is_admin());

-- A provider can see its own placements. It cannot create, activate, reorder
-- or extend one: that is an administrator's action, and there is no
-- INSERT/UPDATE policy here that would let a provider try.
create policy "providers read their own placements"
  on public.sponsored_placements for select
  using (public.is_provider_member(provider_id) or public.is_admin());

create policy "active placements are readable by anyone"
  on public.sponsored_placements for select
  using (status = 'active' and (ends_at is null or ends_at > now()));

create policy "admins manage placements"
  on public.sponsored_placements for all
  using (public.is_admin()) with check (public.is_admin());

-- Anyone may record an impression or a click; nobody but an admin may read
-- them back. Rate limiting happens in the application.
create policy "anyone may record an ad event"
  on public.ad_events for insert with check (true);
create policy "admins read ad events"
  on public.ad_events for select using (public.is_admin());

-- -----------------------------------------------------------------------------
-- Moderation and operations
-- -----------------------------------------------------------------------------

create policy "anyone may file a report"
  on public.reports for insert with check (true);
create policy "reporters read their own reports"
  on public.reports for select
  using (reporter_id = auth.uid() or public.is_admin());
create policy "admins manage reports"
  on public.reports for all using (public.is_admin()) with check (public.is_admin());

create policy "users read their own notifications"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());
create policy "users mark their own notifications read"
  on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admins manage notifications"
  on public.notifications for all using (public.is_admin()) with check (public.is_admin());

-- Read-only to admins. Nothing writes here except server-side code holding the
-- service-role key, which bypasses RLS.
create policy "admins read the audit log"
  on public.audit_logs for select using (public.is_admin());

-- `stripe_webhook_events` and `verification_tokens` intentionally have no
-- policies at all. RLS is enabled, so anon and authenticated are denied
-- everything; only the service role can touch them.

revoke all on public.stripe_webhook_events from anon, authenticated;
revoke all on public.verification_tokens from anon, authenticated;
revoke all on public.audit_logs from anon, authenticated;

-- =============================================================================
-- Public views
--
-- These are the *only* anonymous read path to providers and garage sales.
-- They are narrow by construction: the private columns are not present, so a
-- future `select *` in application code cannot widen the exposure.
--
-- The views run with the definer's rights (the default, `security_invoker` is
-- off), which is what lets them read the base tables that anon cannot.
-- =============================================================================

create view public.public_providers
with (security_barrier = true)
as
select
  p.id,
  p.slug,
  p.public_name,
  p.description,
  p.public_phone,
  p.public_email,
  p.website_url,
  p.years_in_business,
  p.years_experience,
  p.logo_path,
  p.hours_json,
  p.emergency_available,
  p.payment_methods_json,
  p.financing_available,
  p.warranty_information,
  p.created_at
from public.providers p
where p.publication_status = 'published'
  and p.application_status = 'approved';

comment on view public.public_providers is
  'Anonymous-safe provider projection. Legal name, private address, moderation state and approver are deliberately absent.';

create view public.public_provider_credentials
with (security_barrier = true)
as
select
  c.provider_id,
  c.credential_type,
  c.public_label,
  c.expires_at
from public.provider_credentials c
join public.providers p on p.id = c.provider_id
where p.publication_status = 'published'
  and p.application_status = 'approved'
  and c.review_status = 'reviewed'
  and c.public_label is not null;

comment on view public.public_provider_credentials is
  'The reviewed-credential sentence only. Never the document path, the identifier, or review notes.';

create view public.public_garage_sales
with (security_barrier = true)
as
select
  s.id,
  s.slug,
  s.title,
  s.description,
  s.neighborhood,
  s.zip_code,
  s.start_at,
  s.end_at,
  s.rain_date,
  s.address_reveal_at,
  s.payment_methods_json,
  s.access_notes,
  s.public_contact,
  -- Rounded coordinates before reveal time; exact ones only afterwards, and
  -- only while the sale is still running. Decided here, in the database, so it
  -- cannot be got wrong by a caller.
  case when now() >= s.address_reveal_at then s.exact_latitude else s.public_latitude end
    as latitude,
  case when now() >= s.address_reveal_at then s.exact_longitude else s.public_longitude end
    as longitude,
  case when now() >= s.address_reveal_at then s.address_line1 else null end as address_line1,
  case when now() >= s.address_reveal_at then s.address_line2 else null end as address_line2,
  (now() >= s.address_reveal_at) as address_revealed,
  s.published_at
from public.garage_sales s
where s.status = 'published'
  and s.end_at > now();

comment on view public.public_garage_sales is
  'Anonymous-safe sale projection. The exact address and coordinates are null until the poster''s reveal time, and the whole row disappears the moment the sale ends.';

create view public.public_sponsored_placements
with (security_barrier = true)
as
select
  sp.id,
  sp.provider_id,
  sp.category_id,
  sp.display_order,
  sp.starts_at,
  sp.ends_at
from public.sponsored_placements sp
join public.providers p on p.id = sp.provider_id
where sp.status = 'active'
  and (sp.ends_at is null or sp.ends_at > now())
  and p.publication_status = 'published'
  and p.application_status = 'approved';

create view public.public_provider_services
with (security_barrier = true)
as
select ps.provider_id, ps.category_id, ps.is_primary
from public.provider_services ps
join public.providers p on p.id = ps.provider_id
where p.publication_status = 'published' and p.application_status = 'approved';

create view public.public_provider_service_areas
with (security_barrier = true)
as
select psa.provider_id, psa.zip_code, psa.neighborhood
from public.provider_service_areas psa
join public.providers p on p.id = psa.provider_id
where p.publication_status = 'published' and p.application_status = 'approved';

grant select on
  public.public_providers,
  public.public_provider_credentials,
  public.public_garage_sales,
  public.public_sponsored_placements,
  public.public_provider_services,
  public.public_provider_service_areas
to anon, authenticated;
