-- Run once after provisioning the publisher. Never add an anon read policy.
-- Only the dedicated publisher gets the app_metadata claim. Users cannot set it.
begin;
do $$
begin
  if (select count(*) from auth.users where deleted_at is null
      and raw_app_meta_data->>'pace_role' = 'publisher') <> 1
    or (select count(*) from auth.users where deleted_at is null
      and raw_app_meta_data->>'pace_role' is distinct from 'publisher') <> 1 then
    raise exception 'Expected exactly one Pace owner and one publisher';
  end if;
end $$;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('pace-updates','pace-updates',false, 22020096, array['application/json','application/zip'])
on conflict(id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Freeze both identities by UUID. No access for later users or untrusted user_metadata.
do $$
declare
  owner_id uuid;
  publisher_id uuid;
begin
  select id into strict owner_id from auth.users where deleted_at is null and
    raw_app_meta_data->>'pace_role' is distinct from 'publisher';
  select id into strict publisher_id from auth.users where deleted_at is null and
    raw_app_meta_data->>'pace_role' = 'publisher';
  drop policy if exists pace_update_read on storage.objects;
  drop policy if exists pace_update_insert on storage.objects;
  drop policy if exists pace_update_pointer on storage.objects;
  execute format($policy$create policy pace_update_read on storage.objects for select to authenticated
    using (bucket_id = 'pace-updates' and (select auth.uid()) in (%L,%L))$policy$,owner_id,publisher_id);
  execute format($policy$create policy pace_update_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'pace-updates' and (select auth.uid()) = %L and
      name ~ '^com[.]personal[.]pace/(production|beta)/(latest[.]json|[0-9]+-[0-9a-f]{64}[.]zip)$')$policy$,publisher_id);
  execute format($policy$create policy pace_update_pointer on storage.objects for update to authenticated
    using (bucket_id = 'pace-updates' and (select auth.uid()) = %L and
      name ~ '^com[.]personal[.]pace/(production|beta)/latest[.]json$')
    with check (bucket_id = 'pace-updates' and (select auth.uid()) = %L and
      name ~ '^com[.]personal[.]pace/(production|beta)/latest[.]json$')$policy$,publisher_id,publisher_id);
end $$;
commit;
