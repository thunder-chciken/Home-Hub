-- =============================================================================
-- Plano Home Hub — initial schema
--
-- Implements the data model in PLANO_HOME_HUB_BUILD_SPEC.md §11.
--
-- Conventions:
--   * UUID primary keys, generated with gen_random_uuid().
--   * created_at / updated_at are timestamptz, always stored in UTC.
--     Rendering in America/Chicago is the application's job.
--   * Money is integer cents. There is no numeric/float money column anywhere.
--   * Enumerated states are Postgres enum types, so an invalid state is a
--     write error rather than a string nobody notices.
--   * Every table gets RLS enabled here. Policies live in 0002; a table with
--     RLS on and no policy denies everything, which is the safe default while
--     migrations are applied in order.
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- -----------------------------------------------------------------------------
-- Enumerated types
-- -----------------------------------------------------------------------------

create type user_role as enum ('homeowner', 'provider_member', 'admin');
create type account_status as enum ('active', 'suspended', 'deleted');
create type provider_member_role as enum ('owner', 'manager', 'staff');

create type provider_application_status as enum (
  'draft', 'pending_review', 'changes_requested', 'approved', 'rejected'
);
create type provider_publication_status as enum (
  'draft', 'published', 'suspended', 'archived'
);

create type credential_type as enum ('license', 'insurance', 'certification', 'bond');
-- 'reviewed' means a person looked at the document. It is deliberately not
-- called 'verified': we never contact an issuing authority (spec §9.2, §29).
create type credential_review_status as enum (
  'not_provided', 'submitted', 'reviewed', 'expired', 'rejected'
);

create type media_moderation_status as enum ('pending', 'approved', 'rejected');

create type service_request_status as enum (
  'draft', 'pending_verification', 'pending_review', 'approved',
  'matched', 'in_progress', 'completed', 'canceled', 'rejected'
);
create type request_urgency as enum ('flexible', 'soon', 'urgent');
create type contact_method as enum ('phone', 'email', 'text');

create type lead_status as enum (
  'assigned', 'viewed', 'accepted', 'declined', 'contacted', 'won', 'lost', 'closed'
);

create type review_status as enum ('pending', 'published', 'hidden', 'rejected');

create type garage_sale_status as enum (
  'draft', 'pending_review', 'published', 'rejected', 'canceled', 'expired'
);

create type billing_interval as enum ('month', 'year');
create type subscription_status as enum (
  'incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused'
);
create type placement_status as enum ('reserved', 'active', 'paused', 'expired', 'canceled');
create type ad_event_type as enum (
  'impression', 'profile_click', 'phone_click', 'website_click', 'quote_start'
);

create type report_subject_type as enum ('provider', 'garage_sale', 'placement', 'review');
create type report_status as enum ('open', 'investigating', 'resolved', 'dismissed');

create type notification_channel as enum ('email', 'in_app');
create type notification_status as enum ('queued', 'sent', 'failed', 'read');

create type verification_purpose as enum ('service_request', 'garage_sale', 'email_change');

-- -----------------------------------------------------------------------------
-- Shared trigger: keep updated_at honest
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- Locality (spec §14) — Plano-only is a product rule, not marketing copy
-- =============================================================================

create table public.localities (
  id            uuid primary key default gen_random_uuid(),
  city          text        not null,
  state         text        not null,
  state_abbr    text        not null,
  time_zone     text        not null default 'America/Chicago',
  is_active     boolean     not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (city, state)
);

create table public.locality_zip_codes (
  id            uuid primary key default gen_random_uuid(),
  locality_id   uuid        not null references public.localities (id) on delete cascade,
  zip_code      text        not null check (zip_code ~ '^\d{5}$'),
  -- PO-box-only ZIPs are valid for a business mailing address but never for a
  -- service request or a garage sale, because nobody lives there.
  is_residential boolean    not null default true,
  created_at    timestamptz not null default now(),
  unique (locality_id, zip_code)
);

create table public.locality_neighborhoods (
  id            uuid primary key default gen_random_uuid(),
  locality_id   uuid        not null references public.localities (id) on delete cascade,
  name          text        not null,
  display_order integer     not null default 0,
  is_active     boolean     not null default true,
  created_at    timestamptz not null default now(),
  unique (locality_id, name)
);

create index locality_zip_codes_lookup_idx
  on public.locality_zip_codes (zip_code) where is_residential;

-- =============================================================================
-- Identity and authorization
-- =============================================================================

create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text,
  email              citext      not null,
  phone              text,
  role               user_role   not null default 'homeowner',
  email_verified_at  timestamptz,
  phone_verified_at  timestamptz,
  status             account_status not null default 'active',
  -- Marketing consent is separate from transactional email, always.
  marketing_opt_in_at timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role) where status = 'active';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Service categories
-- =============================================================================

create table public.service_categories (
  id                uuid primary key default gen_random_uuid(),
  name              text        not null unique,
  slug              text        not null unique,
  short_description text        not null,
  long_description  text        not null default '',
  icon_key          text        not null,
  display_order     integer     not null default 0,
  is_active         boolean     not null default true,
  seo_title         text        not null,
  seo_description   text        not null,
  faqs              jsonb       not null default '[]'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index service_categories_active_idx
  on public.service_categories (display_order) where is_active;

create trigger service_categories_set_updated_at
  before update on public.service_categories
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Providers
-- =============================================================================

create table public.providers (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique,

  -- The legal name is operational data. Only public_name is ever rendered.
  legal_name            text not null,
  public_name           text not null,
  primary_contact_name  text not null,

  public_phone          text,
  public_email          citext,
  website_url           text,

  -- Private: the business's own address. Never included in a public payload.
  address_line1         text,
  address_line2         text,
  address_city          text,
  address_state         text,
  address_zip           text,

  years_in_business     integer check (years_in_business >= 0),
  years_experience      integer check (years_experience >= 0),
  description           text not null default '',
  logo_path             text,
  hours_json            jsonb not null default '{}'::jsonb,
  emergency_available   boolean not null default false,
  payment_methods_json  jsonb not null default '[]'::jsonb,
  financing_available   boolean not null default false,
  warranty_information  text,

  application_status    provider_application_status not null default 'draft',
  publication_status    provider_publication_status not null default 'draft',

  -- Serving Plano is required; being headquartered here is not. An admin
  -- reviews the claim explicitly (spec §14).
  serves_market_confirmed_at timestamptz,

  approved_at           timestamptz,
  approved_by           uuid references public.profiles (id) on delete set null,
  suspended_at          timestamptz,
  suspension_reason     text,

  agreement_version     text,
  agreement_accepted_at timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  -- A provider can only be published once an admin has approved it. Payment
  -- cannot publish an unapproved business (spec §10) — the database refuses.
  constraint published_requires_approval check (
    publication_status <> 'published' or application_status = 'approved'
  )
);

create index providers_public_idx
  on public.providers (publication_status) where publication_status = 'published';
create index providers_application_queue_idx
  on public.providers (application_status, created_at);

create trigger providers_set_updated_at
  before update on public.providers
  for each row execute function public.set_updated_at();

create table public.provider_members (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.providers (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  member_role  provider_member_role not null default 'staff',
  created_at   timestamptz not null default now(),
  unique (provider_id, user_id)
);

create index provider_members_user_idx on public.provider_members (user_id);

create table public.provider_services (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.providers (id) on delete cascade,
  category_id  uuid not null references public.service_categories (id) on delete cascade,
  description  text,
  is_primary   boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (provider_id, category_id)
);

create index provider_services_category_idx on public.provider_services (category_id);

create table public.provider_service_areas (
  id            uuid primary key default gen_random_uuid(),
  provider_id   uuid not null references public.providers (id) on delete cascade,
  zip_code      text not null check (zip_code ~ '^\d{5}$'),
  neighborhood  text,
  created_at    timestamptz not null default now(),
  unique (provider_id, zip_code)
);

create index provider_service_areas_zip_idx on public.provider_service_areas (zip_code);

create table public.provider_media (
  id                 uuid primary key default gen_random_uuid(),
  provider_id        uuid not null references public.providers (id) on delete cascade,
  -- Storage object path. Private bucket until moderation approves it.
  storage_path       text not null,
  media_type         text not null default 'image',
  alt_text           text,
  display_order      integer not null default 0,
  moderation_status  media_moderation_status not null default 'pending',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index provider_media_provider_idx
  on public.provider_media (provider_id, display_order);

create trigger provider_media_set_updated_at
  before update on public.provider_media
  for each row execute function public.set_updated_at();

create table public.provider_credentials (
  id                 uuid primary key default gen_random_uuid(),
  provider_id        uuid not null references public.providers (id) on delete cascade,
  credential_type    credential_type not null,
  name               text not null,
  identifier         text,
  issuing_authority  text,
  issued_at          date,
  expires_at         date,
  -- Private storage path. Never exposed in a public payload, ever.
  document_path      text,
  review_status      credential_review_status not null default 'submitted',
  reviewed_at        timestamptz,
  reviewed_by        uuid references public.profiles (id) on delete set null,
  -- The exact sentence shown publicly, e.g. "Insurance document reviewed
  -- through June 2027". Written by an admin at review time; never generated
  -- from a template that could overstate what was checked.
  public_label       text,
  review_notes       text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  -- A public label may only exist on a credential that was actually reviewed.
  constraint label_requires_review check (
    public_label is null or review_status in ('reviewed', 'expired')
  )
);

create index provider_credentials_provider_idx on public.provider_credentials (provider_id);
create index provider_credentials_expiry_idx
  on public.provider_credentials (expires_at)
  where review_status = 'reviewed' and expires_at is not null;

create trigger provider_credentials_set_updated_at
  before update on public.provider_credentials
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Service requests and leads
-- =============================================================================

create table public.service_requests (
  id            uuid primary key default gen_random_uuid(),
  homeowner_id  uuid references public.profiles (id) on delete set null,
  category_id   uuid not null references public.service_categories (id) on delete restrict,

  title         text not null,
  description   text not null,

  -- Private. A service request is never a public page (spec §9.1).
  address_line1 text,
  address_line2 text,
  zip_code      text not null check (zip_code ~ '^\d{5}$'),
  neighborhood  text,

  preferred_date date,
  is_flexible_timing boolean not null default true,
  urgency       request_urgency not null default 'flexible',

  -- Contact snapshot: what the homeowner gave at submission time, so a later
  -- profile edit does not silently rewrite what a provider was told.
  contact_name  text not null,
  contact_email citext not null,
  contact_phone text,
  preferred_contact contact_method not null default 'email',

  -- Consent is recorded with the exact text version that was agreed to.
  share_consent_at       timestamptz,
  share_consent_version  text,
  marketing_consent_at   timestamptz,

  status        service_request_status not null default 'draft',
  verified_at   timestamptz,
  approved_at   timestamptz,
  approved_by   uuid references public.profiles (id) on delete set null,
  rejection_reason text,
  closed_at     timestamptz,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- A request cannot leave the queue without recorded sharing consent.
  constraint sharing_requires_consent check (
    status not in ('approved', 'matched', 'in_progress', 'completed')
    or share_consent_at is not null
  )
);

create index service_requests_homeowner_idx
  on public.service_requests (homeowner_id, created_at desc);
create index service_requests_queue_idx
  on public.service_requests (status, created_at)
  where status in ('pending_review', 'approved');
create index service_requests_category_zip_idx
  on public.service_requests (category_id, zip_code);

create trigger service_requests_set_updated_at
  before update on public.service_requests
  for each row execute function public.set_updated_at();

create table public.service_request_media (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.service_requests (id) on delete cascade,
  -- Private bucket. Reachable only through a short-lived signed URL.
  storage_path text not null,
  media_type   text not null default 'image',
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);

create index service_request_media_request_idx
  on public.service_request_media (request_id, sort_order);

create table public.lead_assignments (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid not null references public.service_requests (id) on delete cascade,
  provider_id     uuid not null references public.providers (id) on delete cascade,
  assigned_by     uuid references public.profiles (id) on delete set null,
  assigned_at     timestamptz not null default now(),
  -- Why this provider got access, recorded at assignment time (spec §9.1).
  assignment_reason text,
  status          lead_status not null default 'assigned',
  first_viewed_at timestamptz,
  responded_at    timestamptz,
  closed_at       timestamptz,
  provider_notes  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (request_id, provider_id)
);

create index lead_assignments_provider_idx
  on public.lead_assignments (provider_id, assigned_at desc);
create index lead_assignments_request_idx on public.lead_assignments (request_id);

create trigger lead_assignments_set_updated_at
  before update on public.lead_assignments
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Reviews and saved items
-- =============================================================================

create table public.reviews (
  id                    uuid primary key default gen_random_uuid(),
  request_id            uuid not null references public.service_requests (id) on delete cascade,
  provider_id           uuid not null references public.providers (id) on delete cascade,
  homeowner_id          uuid not null references public.profiles (id) on delete cascade,
  rating                integer not null check (rating between 1 and 5),
  comment               text,
  status                review_status not null default 'pending',
  provider_response     text,
  provider_responded_at timestamptz,
  moderated_by          uuid references public.profiles (id) on delete set null,
  moderated_at          timestamptz,
  hidden_reason         text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- One review per homeowner, per request, per provider (spec §9.6).
  unique (request_id, provider_id, homeowner_id)
);

create index reviews_provider_published_idx
  on public.reviews (provider_id) where status = 'published';

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.saved_providers (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, provider_id)
);

-- =============================================================================
-- Garage sales
-- =============================================================================

create table public.garage_sale_categories (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  slug          text not null unique,
  display_order integer not null default 0,
  is_active     boolean not null default true
);

create table public.garage_sales (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid references public.profiles (id) on delete set null,
  slug            text not null unique,
  title           text not null,
  description     text not null default '',

  -- Private exact location. The public surface exposes neighborhood, ZIP and
  -- the rounded coordinates only, and only until the sale ends (spec §9.4).
  address_line1   text not null,
  address_line2   text,
  zip_code        text not null check (zip_code ~ '^\d{5}$'),
  neighborhood    text,
  exact_latitude  double precision,
  exact_longitude double precision,

  -- Rounded to roughly a neighbourhood block for public map output.
  public_latitude  double precision,
  public_longitude double precision,

  start_at        timestamptz not null,
  end_at          timestamptz not null,
  rain_date       date,
  -- The poster chooses when the exact address becomes visible. Default is
  -- shortly before the sale, set by the application, not by the database.
  address_reveal_at timestamptz not null,

  payment_methods_json jsonb not null default '[]'::jsonb,
  access_notes    text,
  public_contact  text,

  status          garage_sale_status not null default 'draft',
  published_at    timestamptz,
  expired_at      timestamptz,
  moderated_by    uuid references public.profiles (id) on delete set null,
  rejection_reason text,

  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint sale_ends_after_it_starts check (end_at > start_at),
  constraint reveal_before_end check (address_reveal_at <= end_at)
);

create index garage_sales_public_idx
  on public.garage_sales (start_at)
  where status = 'published';
create index garage_sales_expiry_idx
  on public.garage_sales (end_at) where status = 'published';
create index garage_sales_owner_idx on public.garage_sales (owner_id, created_at desc);

create trigger garage_sales_set_updated_at
  before update on public.garage_sales
  for each row execute function public.set_updated_at();

create table public.garage_sale_media (
  id                uuid primary key default gen_random_uuid(),
  garage_sale_id    uuid not null references public.garage_sales (id) on delete cascade,
  storage_path      text not null,
  alt_text          text,
  display_order     integer not null default 0,
  moderation_status media_moderation_status not null default 'pending',
  created_at        timestamptz not null default now()
);

create index garage_sale_media_sale_idx
  on public.garage_sale_media (garage_sale_id, display_order);

create table public.garage_sale_category_links (
  garage_sale_id uuid not null references public.garage_sales (id) on delete cascade,
  category_id    uuid not null references public.garage_sale_categories (id) on delete cascade,
  primary key (garage_sale_id, category_id)
);

create table public.saved_garage_sales (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  garage_sale_id uuid not null references public.garage_sales (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, garage_sale_id)
);

-- =============================================================================
-- Advertising and billing
-- =============================================================================

create table public.plans (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  slug             text not null unique,
  -- Integer cents. Never a float.
  price_cents      integer not null check (price_cents >= 0),
  billing_interval billing_interval not null default 'month',
  price_qualifier  text,
  summary          text not null default '',
  features_json    jsonb not null default '[]'::jsonb,
  is_active        boolean not null default true,
  -- Grants the right to hold one sponsored category placement.
  grants_sponsored_slot boolean not null default false,
  stripe_price_id  text unique,
  display_order    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

create table public.provider_subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  provider_id            uuid not null references public.providers (id) on delete cascade,
  plan_id                uuid not null references public.plans (id) on delete restrict,
  stripe_customer_id     text,
  stripe_subscription_id text unique,
  status                 subscription_status not null default 'incomplete',
  current_period_start   timestamptz,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  canceled_at            timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index provider_subscriptions_provider_idx
  on public.provider_subscriptions (provider_id, status);

create trigger provider_subscriptions_set_updated_at
  before update on public.provider_subscriptions
  for each row execute function public.set_updated_at();

create table public.sponsored_placements (
  id              uuid primary key default gen_random_uuid(),
  provider_id     uuid not null references public.providers (id) on delete cascade,
  category_id     uuid not null references public.service_categories (id) on delete cascade,
  subscription_id uuid references public.provider_subscriptions (id) on delete set null,
  starts_at       timestamptz not null default now(),
  ends_at         timestamptz,
  display_order   integer not null default 1 check (display_order between 1 and 5),
  status          placement_status not null default 'reserved',
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint placement_ends_after_it_starts check (ends_at is null or ends_at > starts_at)
);

-- The five-slot cap, enforced by the database rather than by hope. A partial
-- unique index means two concurrent transactions cannot both take slot 3.
create unique index sponsored_placements_active_slot_idx
  on public.sponsored_placements (category_id, display_order)
  where status = 'active';

create index sponsored_placements_category_idx
  on public.sponsored_placements (category_id, display_order) where status = 'active';
create index sponsored_placements_provider_idx on public.sponsored_placements (provider_id);

create trigger sponsored_placements_set_updated_at
  before update on public.sponsored_placements
  for each row execute function public.set_updated_at();

create table public.ad_events (
  id            uuid primary key default gen_random_uuid(),
  placement_id  uuid not null references public.sponsored_placements (id) on delete cascade,
  event_type    ad_event_type not null,
  occurred_at   timestamptz not null default now(),
  -- A rotating, salted session key. Not an identifier we can resolve back to a
  -- person, and never raw form content (spec §20).
  session_key   text,
  created_at    timestamptz not null default now()
);

create index ad_events_placement_idx on public.ad_events (placement_id, occurred_at desc);
create index ad_events_type_idx on public.ad_events (event_type, occurred_at desc);

-- =============================================================================
-- Moderation and operations
-- =============================================================================

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  reporter_id    uuid references public.profiles (id) on delete set null,
  reporter_email citext,
  subject_type   report_subject_type not null,
  subject_id     uuid not null,
  reason         text not null,
  details        text,
  status         report_status not null default 'open',
  resolution_notes text,
  resolved_at    timestamptz,
  resolved_by    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index reports_queue_idx on public.reports (status, created_at);
create index reports_subject_idx on public.reports (subject_type, subject_id);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete cascade,
  -- Kept for a notification sent to an address with no account yet, e.g. the
  -- verification email for an anonymous service request.
  to_email   citext,
  type       text not null,
  subject    text not null,
  body       text not null,
  channel    notification_channel not null default 'email',
  status     notification_status not null default 'queued',
  sent_at    timestamptz,
  read_at    timestamptz,
  error      text,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_queue_idx on public.notifications (status, created_at)
  where status = 'queued';

create table public.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles (id) on delete set null,
  action        text not null,
  entity_type   text not null,
  entity_id     uuid,
  -- Before/after snapshots with secrets and file contents excluded. The
  -- application is responsible for redaction before it writes here.
  before_data   jsonb,
  after_data    jsonb,
  created_at    timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_user_id, created_at desc);

create table public.stripe_webhook_events (
  id              uuid primary key default gen_random_uuid(),
  -- Idempotency: a replayed event is a no-op because this insert conflicts.
  stripe_event_id text not null unique,
  event_type      text not null,
  status          text not null default 'received',
  processed_at    timestamptz,
  error_summary   text,
  created_at      timestamptz not null default now()
);

create table public.verification_tokens (
  id            uuid primary key default gen_random_uuid(),
  -- SHA-256 of the token. The plaintext token exists only in the emailed link,
  -- so a database leak does not hand over usable verification links.
  token_hash    text not null unique,
  purpose       verification_purpose not null,
  email         citext not null,
  entity_id     uuid,
  expires_at    timestamptz not null,
  consumed_at   timestamptz,
  created_at    timestamptz not null default now()
);

create index verification_tokens_cleanup_idx on public.verification_tokens (expires_at);

-- =============================================================================
-- Row Level Security: on for every table. Policies are added in 0002.
--
-- Enabling RLS with no policy denies all access to anon and authenticated
-- roles, so the window between this migration and the next is closed, not open.
-- =============================================================================

alter table public.localities                 enable row level security;
alter table public.locality_zip_codes         enable row level security;
alter table public.locality_neighborhoods     enable row level security;
alter table public.profiles                   enable row level security;
alter table public.service_categories         enable row level security;
alter table public.providers                  enable row level security;
alter table public.provider_members           enable row level security;
alter table public.provider_services          enable row level security;
alter table public.provider_service_areas     enable row level security;
alter table public.provider_media             enable row level security;
alter table public.provider_credentials       enable row level security;
alter table public.service_requests           enable row level security;
alter table public.service_request_media      enable row level security;
alter table public.lead_assignments           enable row level security;
alter table public.reviews                    enable row level security;
alter table public.saved_providers            enable row level security;
alter table public.garage_sale_categories     enable row level security;
alter table public.garage_sales               enable row level security;
alter table public.garage_sale_media          enable row level security;
alter table public.garage_sale_category_links enable row level security;
alter table public.saved_garage_sales         enable row level security;
alter table public.plans                      enable row level security;
alter table public.provider_subscriptions     enable row level security;
alter table public.sponsored_placements       enable row level security;
alter table public.ad_events                  enable row level security;
alter table public.reports                    enable row level security;
alter table public.notifications              enable row level security;
alter table public.audit_logs                 enable row level security;
alter table public.stripe_webhook_events      enable row level security;
alter table public.verification_tokens        enable row level security;
