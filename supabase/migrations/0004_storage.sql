-- =============================================================================
-- Plano Home Hub — storage buckets and object policies (spec §12)
--
-- Every bucket is private. Public delivery happens through short-lived signed
-- URLs minted server-side, after the server has checked that the object is
-- actually publishable — approved moderation, a published provider, a sale
-- that has not ended.
--
-- Why not a public bucket for approved images? Because two of the four rules
-- are conditional over time ("public only after moderation", "public only
-- while the listing is active"), and a public bucket cannot express a
-- condition. A file placed in a public bucket stays reachable at a guessable
-- URL after the listing expires. Signed URLs cost us CDN caching and buy back
-- the ability to stop serving something.
--
-- Path convention for every bucket: `<owning-entity-id>/<random>.<ext>`.
-- The policies below read that first path segment, so an object's owner is
-- derived from where it sits rather than from a column a client could set.
-- =============================================================================

-- A cast that returns null instead of raising on a malformed path segment.
-- Without this, an object named `nonsense/x.jpg` would error inside a policy
-- rather than simply failing to match.
create or replace function public.safe_uuid(value text)
returns uuid
language plpgsql
immutable
as $$
begin
  return value::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

-- The owning entity id for a storage object, from its first path segment.
create or replace function public.storage_entity_id(object_name text)
returns uuid
language sql
immutable
as $$
  select public.safe_uuid((storage.foldername(object_name))[1]);
$$;

-- -----------------------------------------------------------------------------
-- Buckets
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'provider-media', 'provider-media', false,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'provider-credentials', 'provider-credentials', false,
    10485760, -- 10 MB
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'service-request-media', 'service-request-media', false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic']
  ),
  (
    'garage-sale-media', 'garage-sale-media', false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic']
  )
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- provider-media — logos and gallery images
-- -----------------------------------------------------------------------------

create policy "provider members read their own media objects"
  on storage.objects for select
  using (
    bucket_id = 'provider-media'
    and (
      public.is_provider_member(public.storage_entity_id(name))
      or public.is_admin()
    )
  );

create policy "provider members upload their own media objects"
  on storage.objects for insert
  with check (
    bucket_id = 'provider-media'
    and public.is_provider_member(public.storage_entity_id(name))
  );

create policy "provider members replace their own media objects"
  on storage.objects for update
  using (
    bucket_id = 'provider-media'
    and public.is_provider_member(public.storage_entity_id(name))
  )
  with check (
    bucket_id = 'provider-media'
    and public.is_provider_member(public.storage_entity_id(name))
  );

create policy "provider members delete their own media objects"
  on storage.objects for delete
  using (
    bucket_id = 'provider-media'
    and (
      public.is_provider_member(public.storage_entity_id(name))
      or public.is_admin()
    )
  );

-- -----------------------------------------------------------------------------
-- provider-credentials — licences, insurance certificates, bonds
--
-- The narrowest bucket in the product. There is no read path for anyone but
-- the owning business and an administrator, and no version of "approved" that
-- widens it: a reviewed credential publishes a sentence, never a document.
-- -----------------------------------------------------------------------------

create policy "credential documents are readable by their owner and admins"
  on storage.objects for select
  using (
    bucket_id = 'provider-credentials'
    and (
      public.is_provider_member(public.storage_entity_id(name))
      or public.is_admin()
    )
  );

create policy "provider members upload their own credential documents"
  on storage.objects for insert
  with check (
    bucket_id = 'provider-credentials'
    and public.is_provider_member(public.storage_entity_id(name))
  );

create policy "provider members replace their own credential documents"
  on storage.objects for update
  using (
    bucket_id = 'provider-credentials'
    and public.is_provider_member(public.storage_entity_id(name))
  )
  with check (
    bucket_id = 'provider-credentials'
    and public.is_provider_member(public.storage_entity_id(name))
  );

create policy "credential documents are deletable by their owner and admins"
  on storage.objects for delete
  using (
    bucket_id = 'provider-credentials'
    and (
      public.is_provider_member(public.storage_entity_id(name))
      or public.is_admin()
    )
  );

-- -----------------------------------------------------------------------------
-- service-request-media — homeowner photos
--
-- Readable by the homeowner who submitted the request, by administrators, and
-- by a provider only while it holds an assignment for that request. Revoking
-- an assignment revokes access to the photos with it.
-- -----------------------------------------------------------------------------

create policy "request photos follow the request"
  on storage.objects for select
  using (
    bucket_id = 'service-request-media'
    and (
      exists (
        select 1 from public.service_requests r
        where r.id = public.storage_entity_id(name)
          and r.homeowner_id = auth.uid()
      )
      or public.has_lead_access(public.storage_entity_id(name))
      or public.is_admin()
    )
  );

create policy "homeowners upload photos to their own request"
  on storage.objects for insert
  with check (
    bucket_id = 'service-request-media'
    and exists (
      select 1 from public.service_requests r
      where r.id = public.storage_entity_id(name)
        and r.homeowner_id = auth.uid()
    )
  );

create policy "homeowners delete photos from their own request"
  on storage.objects for delete
  using (
    bucket_id = 'service-request-media'
    and (
      exists (
        select 1 from public.service_requests r
        where r.id = public.storage_entity_id(name)
          and r.homeowner_id = auth.uid()
      )
      or public.is_admin()
    )
  );

-- -----------------------------------------------------------------------------
-- garage-sale-media — sale photos
-- -----------------------------------------------------------------------------

create policy "sale photos are readable by their poster and admins"
  on storage.objects for select
  using (
    bucket_id = 'garage-sale-media'
    and (
      exists (
        select 1 from public.garage_sales s
        where s.id = public.storage_entity_id(name)
          and s.owner_id = auth.uid()
      )
      or public.is_admin()
    )
  );

create policy "posters upload photos to their own sale"
  on storage.objects for insert
  with check (
    bucket_id = 'garage-sale-media'
    and exists (
      select 1 from public.garage_sales s
      where s.id = public.storage_entity_id(name)
        and s.owner_id = auth.uid()
    )
  );

create policy "posters delete photos from their own sale"
  on storage.objects for delete
  using (
    bucket_id = 'garage-sale-media'
    and (
      exists (
        select 1 from public.garage_sales s
        where s.id = public.storage_entity_id(name)
          and s.owner_id = auth.uid()
      )
      or public.is_admin()
    )
  );
