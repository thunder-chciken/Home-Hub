-- =============================================================================
-- Plano Home Hub — directory projections for the public site
--
-- Milestone 1 rendered providers and garage sales from TypeScript fixtures
-- while the same records also sat in the database. Two sources of truth for the
-- same rows is a bug waiting to happen, so the public pages now read from here
-- and the fixtures are deleted.
--
-- These views aggregate what a listing card and a profile page actually need,
-- in one round trip, and — like `public_providers` — they simply do not contain
-- the private columns. Adding a field to a card cannot accidentally widen the
-- exposure, because there is nothing wider to reach for.
--
-- Reference data (service categories, plans, the Plano locality) deliberately
-- stays canonical in TypeScript: it is configuration rather than records, it is
-- needed at build time for static generation, and `npm run db:seed` pushes it
-- here so foreign keys and RLS have something to point at. An integration test
-- asserts the two agree, so they cannot drift quietly.
-- =============================================================================

-- Two things the fixtures carried that the schema did not yet model.
alter table public.providers
  add column if not exists tagline text,
  -- Marks seeded demo content. Demo records are labelled in the UI, served
  -- `noindex`, and excluded from the sitemap.
  add column if not exists is_demo boolean not null default false;

alter table public.garage_sales
  add column if not exists is_demo boolean not null default false;

-- -----------------------------------------------------------------------------
-- Provider directory
-- -----------------------------------------------------------------------------

create or replace view public.public_provider_directory
with (security_barrier = true)
as
select
  p.id,
  p.slug,
  p.public_name,
  coalesce(p.tagline, '') as tagline,
  p.description,
  p.public_phone,
  p.website_url,
  coalesce(p.years_in_business, 0) as years_in_business,
  p.emergency_available,
  p.financing_available,
  p.is_demo,

  coalesce(
    (
      select array_agg(c.slug order by ps.is_primary desc, c.display_order)
      from public.provider_services ps
      join public.service_categories c on c.id = ps.category_id
      where ps.provider_id = p.id
    ),
    array[]::text[]
  ) as category_slugs,

  coalesce(
    (
      select array_agg(distinct psa.zip_code order by psa.zip_code)
      from public.provider_service_areas psa
      where psa.provider_id = p.id
    ),
    array[]::text[]
  ) as service_area_zips,

  coalesce(
    (
      select array_agg(distinct psa.neighborhood order by psa.neighborhood)
      from public.provider_service_areas psa
      where psa.provider_id = p.id and psa.neighborhood is not null
    ),
    array[]::text[]
  ) as neighborhoods,

  -- Only the reviewed sentence and its expiry. Never the document path, the
  -- licence number, or the reviewer's notes.
  coalesce(
    (
      select jsonb_agg(
               jsonb_build_object(
                 'type', pc.credential_type,
                 'label', pc.public_label,
                 'reviewedThrough', pc.expires_at
               )
               order by pc.credential_type
             )
      from public.provider_credentials pc
      where pc.provider_id = p.id
        and pc.review_status = 'reviewed'
        and pc.public_label is not null
    ),
    '[]'::jsonb
  ) as credentials,

  -- Null when there are no published reviews, so the UI shows an honest empty
  -- state rather than a fabricated score.
  (
    select round(avg(r.rating)::numeric, 1)
    from public.reviews r
    where r.provider_id = p.id and r.status = 'published'
  ) as rating_average,
  (
    select count(*)
    from public.reviews r
    where r.provider_id = p.id and r.status = 'published'
  ) as rating_count

from public.providers p
where p.publication_status = 'published'
  and p.application_status = 'approved';

comment on view public.public_provider_directory is
  'Everything a public provider card or profile needs, in one query. Contains no private column.';

-- -----------------------------------------------------------------------------
-- Garage sale listings
-- -----------------------------------------------------------------------------

create or replace view public.public_garage_sale_listings
with (security_barrier = true)
as
select
  s.id,
  s.slug,
  s.title,
  s.description,
  coalesce(s.neighborhood, 'Plano') as neighborhood,
  s.zip_code,
  s.start_at,
  s.end_at,
  s.rain_date,
  s.address_reveal_at,
  s.payment_methods_json,
  s.access_notes,
  s.public_contact,
  s.is_demo,

  -- Reveal is decided here rather than by the caller, so it cannot be got
  -- wrong at a call site. The whole row disappears once the sale ends.
  (now() >= s.address_reveal_at) as address_revealed,
  case when now() >= s.address_reveal_at then s.address_line1 else null end as address_line1,
  case when now() >= s.address_reveal_at then s.exact_latitude else s.public_latitude end
    as latitude,
  case when now() >= s.address_reveal_at then s.exact_longitude else s.public_longitude end
    as longitude,

  coalesce(
    (
      select array_agg(gc.name order by gc.display_order)
      from public.garage_sale_category_links gl
      join public.garage_sale_categories gc on gc.id = gl.category_id
      where gl.garage_sale_id = s.id
    ),
    array[]::text[]
  ) as item_categories

from public.garage_sales s
where s.status = 'published'
  and s.end_at > now();

comment on view public.public_garage_sale_listings is
  'Active sales only. The exact address and coordinates are null until the poster''s reveal time, and the row vanishes the moment the sale ends.';

grant select on
  public.public_provider_directory,
  public.public_garage_sale_listings
to anon, authenticated;
