-- =============================================================================
-- Public directory: markets replace ZIP codes as the area a provider serves
--
-- A provider used to list seven ZIP codes and a card could honestly say
-- "serves 7 Plano ZIPs". Across two states the useful statement is "serves
-- Dallas–Fort Worth and Houston", so the directory view carries markets.
--
-- ZIP codes stay in the projection: a business that wants to name specific ZIPs
-- on its profile still can, and that is display detail. It is simply no longer
-- what matching reads.
-- =============================================================================

-- Column order and names change, which `create or replace view` refuses.
drop view if exists public.public_provider_directory;

create view public.public_provider_directory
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
  p.state_code,

  coalesce(
    (
      select array_agg(c.slug order by ps.is_primary desc, c.display_order)
      from public.provider_services ps
      join public.service_categories c on c.id = ps.category_id
      where ps.provider_id = p.id
    ),
    array[]::text[]
  ) as category_slugs,

  -- The markets this business says it serves. Ordered so a card reads the same
  -- way every time.
  coalesce(
    (
      select jsonb_agg(
               jsonb_build_object('slug', m.slug, 'name', m.name, 'stateCode', m.state_code)
               order by m.state_code, m.display_order
             )
      from public.provider_markets pm
      join public.markets m on m.id = pm.market_id
      where pm.provider_id = p.id and m.is_active
    ),
    '[]'::jsonb
  ) as markets,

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

-- Garage sales gain their market, so browsing can be scoped to where the
-- visitor actually is rather than showing every sale in two states.
drop view if exists public.public_garage_sale_listings;

create view public.public_garage_sale_listings
with (security_barrier = true)
as
select
  s.id,
  s.slug,
  s.title,
  s.description,
  coalesce(s.neighborhood, '') as neighborhood,
  s.zip_code,
  m.slug as market_slug,
  m.name as market_name,
  m.state_code,
  s.start_at,
  s.end_at,
  s.rain_date,
  s.address_reveal_at,
  s.payment_methods_json,
  s.access_notes,
  s.public_contact,
  s.is_demo,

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
join public.markets m on m.id = s.market_id
where s.status = 'published'
  and s.end_at > now();

grant select on
  public.public_provider_directory,
  public.public_garage_sale_listings
to anon, authenticated;
